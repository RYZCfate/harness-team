/**
 * Pure, Node-free presentation labels, key-discussion heuristics, and briefing summaries.
 * Safe to bundle directly into browser UIs (`dsh-client`) as well as Node hosts (`codex-plugin`).
 */

import type { RunSnapshot } from "./orchestrator.js";

export const ROLE_LABELS: Readonly<Record<string, string>> = {
  architect: "架构师",
  developer: "开发",
  dev: "开发",
  qa: "测试 QA",
  reviewer: "审查",
};

export const AGENT_STATE_LABELS: Readonly<Record<string, string>> = {
  Working: "进行中",
  Waiting: "等待协作",
  Idle: "待命",
  Blocked_Human: "等待拍板",
  Done: "已完成",
  Paused: "已暂停",
  Error: "异常",
};

export const RUN_STATUS_LABELS: Readonly<Record<string, string>> = {
  bootstrapping: "初始化中",
  awaiting_plan: "等待批准方案",
  running: "开发中",
  paused: "已暂停",
  awaiting_delivery: "等待确认交付",
  delivered: "已交付 main",
  stopped: "已终止",
  failed: "运行异常",
};

export const KEY_DECISION_RE =
  /(选型|架构|接口|契约|方案|权衡|调整|重构|兼容|风险|性能|安全|拆分|放弃|改用|采用|反对|分歧|trade-?off|schema|contract|breaking|refactor|migrate|architecture|decision|proposal|reject)/i;

export function isKeyDiscussionMessage(msg: {
  readonly content: string;
  readonly stance?: string | null;
  readonly kind?: string | null;
}): boolean {
  if (
    msg.stance === "disagree" ||
    msg.stance === "proposal" ||
    msg.kind === "contract" ||
    msg.kind === "bug" ||
    msg.kind === "human_interject"
  ) {
    return true;
  }
  return KEY_DECISION_RE.test(msg.content);
}

/** Format a concise human-readable Markdown briefing from a `RunSnapshot`. */
export function summarizeRunSnapshot(snap: RunSnapshot): string {
  const { run, agents, tickets, openDecisions, revisions, threads } = snap;
  const latestRev = revisions.length > 0 ? revisions[revisions.length - 1]!.revId : 0;

  const lines: string[] = [
    `### AI Team 进展简报`,
    `- **目标**：${run.goal}`,
    `- **当前进展**：${run.status} · 集成分支 \`${run.integrationBranch}\`（已通过验收 **${revisions.length}** 个版本${latestRev > 0 ? `，最新 v${latestRev}` : ""}）`,
  ];

  if (agents.length > 0) {
    lines.push(
      `- **成员概况**：${agents
        .map(
          (a) =>
            `${ROLE_LABELS[a.role] ?? a.role}(${a.moduleId ?? a.agentId})：${AGENT_STATE_LABELS[a.state] ?? a.state}`,
        )
        .join("；")}`,
    );
  }
  if (tickets.length > 0) {
    const merged = tickets.filter(
      (t) => t.state === "Merged" || t.state === "Auto_Closed_Stale",
    ).length;
    lines.push(`- **任务完成度**：${merged} / ${tickets.length} 项任务已验收合入`);
  }

  if (openDecisions.length > 0) {
    lines.push("", "#### 等待你拍板");
    for (const d of openDecisions) {
      lines.push(`- **${d.title}**（可选：${d.options.join(" / ")}）\n  ${d.summary}`);
    }
  }

  const allMsgs = threads.flatMap((t) => t.messages);
  const keyMsgs = allMsgs.filter((m) => isKeyDiscussionMessage(m));
  const routineCount = allMsgs.length - keyMsgs.length;
  if (keyMsgs.length > 0 || routineCount > 0) {
    lines.push("", "#### 内部讨论要点");
    for (const m of keyMsgs.slice(-5)) {
      const to = m.recipientId ? ` → ${m.recipientId}` : "";
      lines.push(`- **${m.senderId}${to}**：${m.content.replace(/\s+/g, " ").slice(0, 180)}`);
    }
    if (routineCount > 0) {
      lines.push(`- *另有 ${routineCount} 条常规进度同步已自动概括省略（可在协作简报面板展开查看）。*`);
    }
  }

  return lines.join("\n");
}
