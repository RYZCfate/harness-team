/** Native Codex MCP `elicitation/create` human-decision & delivery loop with graceful fallback. */

import type { HumanDecisionRecord } from "../domain/index.js";
import {
  countVerifiedRevisions,
  formatDecisionOption,
  formatDecisionTitle,
  type RunSnapshot,
  type TeamOrchestrator,
} from "../runtime/index.js";
import { sendDesktopNotification } from "./desktop-notify.js";

export type ClientRequestFn = (
  method: string,
  params: Record<string, unknown>,
  timeoutMs?: number,
) => Promise<Record<string, unknown>>;

export interface ElicitationFlowResult {
  readonly snapshot: RunSnapshot;
  readonly elicitedDecisions: number;
  readonly delivered?: { readonly deliveredSha: string; readonly targetBranch: string };
}

function buildDecisionMessage(decision: HumanDecisionRecord, snap: RunSnapshot): string {
  const lines = [`【AI Team 等待你拍板】${formatDecisionTitle(decision.title)}`, decision.summary];
  if (snap.modules.length > 0) {
    lines.push(
      `模块边界: ${snap.modules.map((m) => `${m.name}(${m.moduleId}: ${m.writeScope.join(", ")})`).join(" | ")}`,
    );
  }
  if (decision.options.length > 0) {
    lines.push(
      `选项说明: ${decision.options.map((o) => `${o} = ${formatDecisionOption(o)}`).join("；")}`,
    );
  }
  return lines.join("\n").slice(0, 1200);
}

function isReadyForMainDelivery(snap: RunSnapshot, requireDeliveryApproval: boolean): boolean {
  if (!requireDeliveryApproval) return false;
  if (snap.openDecisions.length > 0) return false;
  if (countVerifiedRevisions(snap.revisions) === 0) return false;
  if (snap.run.status === "delivered" || snap.run.status === "stopped" || snap.run.status === "failed") {
    return false;
  }
  if (snap.run.status === "awaiting_delivery") return true;
  const anyActive = snap.agents.some((a) => a.state === "Working" || a.state === "Waiting");
  return !anyActive;
}

/**
 * When a foreground run hits a human decision card (plan approval / escalation) or finishes
 * verification ready for `main` delivery:
 * 1. Sends a non-blocking OS desktop notification.
 * 2. If the Codex client advertises `elicitation`, pops a native structured confirmation form
 *    directly inside Codex and seamlessly resumes the team upon acceptance.
 * 3. If the client doesn't support elicitation or user cancels, returns cleanly at the checkpoint.
 */
export async function driveElicitationCheckpoints(options: {
  readonly orchestrator: TeamOrchestrator;
  readonly initialSnapshot: RunSnapshot;
  readonly clientSupportsElicitation: boolean;
  readonly requestClient?: ClientRequestFn;
  readonly enableDesktopNotify?: boolean;
  readonly onProgress?: (message: string) => void;
  readonly maxRounds?: number;
}): Promise<ElicitationFlowResult> {
  let snap = options.initialSnapshot;
  let elicitedDecisions = 0;
  const maxRounds = options.maxRounds ?? 6;
  const canElicit = Boolean(options.clientSupportsElicitation && options.requestClient);

  for (let round = 0; round < maxRounds; round += 1) {
    if (snap.openDecisions.length > 0) {
      const decision = snap.openDecisions[0]!;
      sendDesktopNotification("AI Team 等待你拍板", decision.title, {
        enabled: options.enableDesktopNotify,
      });

      if (!canElicit || !options.requestClient) {
        return { snapshot: snap, elicitedDecisions };
      }

      options.onProgress?.(`🔔 等待你在 Codex 弹窗确认: ${decision.title}`);
      let resp: Record<string, unknown>;
      try {
        resp = await options.requestClient(
          "elicitation/create",
          {
            mode: "form",
            message: buildDecisionMessage(decision, snap),
            requestedSchema: {
              type: "object",
              properties: {
                option: {
                  type: "string",
                  title: "选择裁决",
                  enum: decision.options.length > 0 ? [...decision.options] : ["approve_plan", "reject_plan"],
                },
                guidance: {
                  type: "string",
                  title: "补充意见或修改说明（可选）",
                },
              },
              required: ["option"],
            },
          },
          600_000,
        );
      } catch {
        return { snapshot: snap, elicitedDecisions };
      }

      if (resp.action !== "accept" || typeof resp.content !== "object" || resp.content === null) {
        return { snapshot: snap, elicitedDecisions };
      }
      const content = resp.content as Record<string, unknown>;
      const chosenOption = String(content.option ?? "").trim();
      if (!chosenOption) {
        return { snapshot: snap, elicitedDecisions };
      }
      const guidance = typeof content.guidance === "string" && content.guidance.trim() ? content.guidance.trim() : null;
      elicitedDecisions += 1;
      options.onProgress?.(`👍 已收到你的拍板 (${chosenOption})，团队继续推进...`);
      snap = await options.orchestrator.resolveDecision({
        runId: snap.run.runId,
        decisionId: decision.decisionId,
        chosenOption,
        humanGuidance: guidance,
        autoDrain: true,
      });
      continue;
    }

    const session = options.orchestrator.getSession(snap.run.runId);
    if (isReadyForMainDelivery(snap, session.profile.policy.require_delivery_approval)) {
      const latestRev = snap.revisions[snap.revisions.length - 1]!;
      sendDesktopNotification(
        "AI Team 验收完成，等待交付主分支",
        `已生成 v${latestRev.revId}，等待你确认合并至 ${snap.run.sourceBranch}`,
        { enabled: options.enableDesktopNotify },
      );

      if (canElicit && options.requestClient) {
        const verifiedCount = countVerifiedRevisions(snap.revisions);
        options.onProgress?.(`🚀 全部验收通过 (v${latestRev.revId})，等待确认交付至 ${snap.run.sourceBranch}...`);
        try {
          const resp = await options.requestClient(
            "elicitation/create",
            {
              mode: "form",
              message:
                `【AI Team 全部验收通过】集成分支 ${snap.run.integrationBranch} 已完成 ${verifiedCount} 个已验证合入版本（最新 v${latestRev.revId}）。是否立即合并交付到主分支 ${snap.run.sourceBranch}？\n` +
                `选项说明: deliver_to_main = ${formatDecisionOption("deliver_to_main")}；review_diff_first = ${formatDecisionOption("review_diff_first")}`,
              requestedSchema: {
                type: "object",
                properties: {
                  action: {
                    type: "string",
                    title: "交付确认",
                    enum: ["deliver_to_main", "review_diff_first"],
                  },
                },
                required: ["action"],
              },
            },
            600_000,
          );
          const content =
            typeof resp.content === "object" && resp.content !== null
              ? (resp.content as Record<string, unknown>)
              : {};
          if (resp.action === "accept" && content.action === "deliver_to_main") {
            const { deliveredSha, snapshot } = await options.orchestrator.deliverToMain(snap.run.runId);
            return {
              snapshot,
              elicitedDecisions: elicitedDecisions + 1,
              delivered: { deliveredSha, targetBranch: snapshot.run.sourceBranch },
            };
          }
        } catch {
          // Fall through cleanly so user can inspect Diff and deliver manually.
        }
      }
    }

    break;
  }

  return { snapshot: snap, elicitedDecisions };
}
