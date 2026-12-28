import { describe, expect, it } from "vitest";

import { RunProgressNarrator, renderCodexLiveRoomHtml } from "../../src/codex-plugin/index.js";
import { TeamProfileSchema } from "../../src/domain/index.js";
import {
  cleanDiscussionContent,
  computeStageIndex,
  countVerifiedRevisions,
  formatAgentLabel,
  formatDecisionOption,
  formatDecisionTitle,
  isBaselineRevision,
  summarizeConfigProfile,
  summarizeInventory,
  summarizeRunSnapshot,
  type RunSnapshot,
} from "../../src/runtime/index.js";

function makeSnapshot(overrides?: Partial<RunSnapshot>): RunSnapshot {
  return {
    run: {
      runId: "run-1",
      goal: "实现订单导出模块",
      repoRoot: "/tmp/repo",
      sourceBranch: "main",
      sourceHeadSha: "aaa111",
      integrationBranch: "team/integration",
      status: "awaiting_plan",
      contractEpoch: 1,
      profileSnapshot: "{}",
      totalTokens: 1200,
      totalCostUsd: 0.02,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:01:00Z",
    },
    modules: [
      {
        runId: "run-1",
        moduleId: "orders",
        name: "订单导出",
        writeScope: ["src/orders/**"],
        contractPaths: ["src/shared/types.ts"],
        dependsOn: [],
        createdAt: "2026-01-01T00:00:10Z",
        updatedAt: "2026-01-01T00:00:10Z",
      },
    ],
    agents: [
      {
        agentId: "architect-1",
        runId: "run-1",
        role: "architect",
        moduleId: null,
        state: "Blocked_Human",
        slotId: "codex-default",
        worktreePath: null,
        branchName: null,
        writeScope: [],
        currentRevId: 1,
        lastGreenSha: null,
        consecutiveFailures: 0,
        totalTokens: 500,
        totalCostUsd: 0.01,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:10Z",
      },
    ],
    tickets: [],
    threads: [
      {
        threadId: "th-1",
        runId: "run-1",
        kind: "review",
        topic: "接口方案讨论",
        state: "Open",
        relatedTicketId: null,
        debateRound: 1,
        maxRounds: 3,
        createdAt: "2026-01-01T00:00:05Z",
        updatedAt: "2026-01-01T00:00:09Z",
        messages: [
          {
            msgId: 1,
            threadId: "th-1",
            runId: "run-1",
            senderId: "dev-orders-1",
            recipientId: "reviewer-1",
            kind: "review",
            stance: "proposal",
            content:
              'Review request for review_id=T-1 (commit 1234abcd): 改用流式 CSV 导出\nWhen done, call submit_review(review_id="T-1", verdict="approve"|"request_changes", comments="...").',
            basedOnRevId: 1,
            commitSha: "1234abcd",
            createdAt: "2026-01-01T00:00:08Z",
          },
        ],
      },
    ],
    openDecisions: [
      {
        decisionId: "D-PLAN-01",
        runId: "run-1",
        triggerReason: "plan_approval",
        targetType: "run",
        targetId: "run-1",
        title: "Approve Architecture & Dynamic Module Plan",
        summary: "拆分为订单导出单模块并行实现",
        options: ["approve_plan", "reject_plan"],
        status: "open",
        chosenOption: null,
        humanGuidance: null,
        evidence: {},
        createdAt: "2026-01-01T00:00:10Z",
        resolvedAt: null,
      },
    ],
    revisions: [
      {
        revId: 1,
        runId: "run-1",
        gitSha: "aaa111",
        parentSha: null,
        sourceTicketId: null,
        sourceAgentId: null,
        moduleId: null,
        contractEpoch: 1,
        filesChanged: [],
        summary: "Initial integration baseline",
        rationale: "baseline",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ],
    recentEvents: [],
    timelineMarkdown: "",
    ...overrides,
  };
}

describe("Presentation helpers, narrator accuracy, and Codex UI safeguards", () => {
  it("excludes initial baseline v1 from verified revision count and stage progression", () => {
    const snap = makeSnapshot();
    expect(isBaselineRevision(snap.revisions[0]!)).toBe(true);
    expect(countVerifiedRevisions(snap.revisions)).toBe(0);
    // Must stay at stage 0 (plan design), never jump to stage 3/4 due to baseline v1!
    expect(computeStageIndex(snap)).toBe(0);
    // Boundary case: null snapshot safely returns -1
    expect(computeStageIndex(null)).toBe(-1);

    const idleBaselineRun = makeSnapshot({
      run: { ...snap.run, status: "running" },
      modules: [],
      openDecisions: [],
      agents: [{ ...snap.agents[0]!, state: "Idle" }],
    });
    expect(computeStageIndex(idleBaselineRun)).toBe(0);

    const readyRun = makeSnapshot({
      run: { ...snap.run, status: "awaiting_delivery" },
      openDecisions: [],
    });
    expect(computeStageIndex(readyRun)).toBe(3);
  });

  it("renders Chinese briefing with module boundaries, cleaned discussion, and next-step guidance", () => {
    const md = summarizeRunSnapshot(makeSnapshot());
    expect(md).toContain("等待批准方案");
    expect(md).toContain("已验收合入 **0** 个版本");
    expect(md).toContain("模块边界划分");
    expect(md).toContain("src/orders/**");
    expect(md).toContain("确认架构与模块拆分方案");
    expect(md).toContain("批准方案并开始开发");
    expect(md).toContain("打回并按意见重画");
    expect(md).toContain("开发 · orders → 审查");
    expect(md).not.toContain("When done, call submit_review");
    expect(md).toContain("**下一步**");

    // Boundary fallback for unknown identifiers
    expect(formatDecisionOption("custom_opt")).toBe("custom_opt");
    expect(formatDecisionTitle("Custom Title")).toBe("Custom Title");
    expect(formatAgentLabel("custom-bot")).toBe("custom-bot");
    expect(cleanDiscussionContent("[QA-12ab] 验证完成")).toBe("验证完成");
  });

  it("narrates real MCP collaboration tools and skips baseline v1 revision", () => {
    const narrator = new RunProgressNarrator();
    const verOut = narrator.narrate({
      type: "agent_event",
      runId: "r1",
      agentId: "dev-auth-1",
      event: { kind: "tool_call", summary: "run_verification", data: { tool: "mcp__ai_team__run_verification" }, tokens: 0, costUsd: 0 },
    });
    expect(verOut[0]?.message).toContain("开发 · auth");
    expect(verOut[0]?.message).toContain("验证测试");

    const qaOut = narrator.narrate({
      type: "agent_event",
      runId: "r1",
      agentId: "qa-1",
      event: { kind: "tool_call", summary: "signoff_qa", data: { tool: "signoff_qa" }, tokens: 0, costUsd: 0 },
    });
    expect(qaOut[0]?.message).toContain("测试 QA");
    expect(qaOut[0]?.message).toContain("QA 验收签字");

    const snapOut = narrator.narrate({ type: "snapshot", runId: "r1", snapshot: makeSnapshot() });
    expect(snapOut.some((x) => x.message.includes("Initial integration baseline"))).toBe(false);
    expect(snapOut.some((x) => x.message.includes("确认架构与模块拆分方案"))).toBe(true);
  });

  it("formats readable config/inventory summaries and embeds UX safeguards in Codex UI HTML", () => {
    const profile = TeamProfileSchema.parse({});
    const cfgMd = summarizeConfigProfile(profile, "/tmp/config.json");
    expect(cfgMd).toContain("AI Team 当前生效配置");
    expect(cfgMd).toContain("标准隔离");

    const invMd = summarizeInventory({ plugins: [], skills: [], mcpServers: [] });
    expect(invMd).toContain("暂未检测到其他宿主插件");

    const html = renderCodexLiveRoomHtml();
    expect(html).toContain("captureInteractionState");
    expect(html).toContain("computeRoomSig");
    expect(html).toContain("btn-discard-cfg");
    expect(html).toContain("confirm-bar");
    expect(html).toContain("diff-line");
    expect(html).toContain("标准隔离（全量可读）");
  });
});
