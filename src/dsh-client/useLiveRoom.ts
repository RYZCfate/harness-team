/** Live Room state, SSE/polling sync, and unified HTTP action helpers for `LiveCollabRoom`. */

import { useEffect, useState } from "react";

import { formatAgentLabel } from "../runtime/presentation.js";

export interface AgentView {
  agentId: string;
  role: string;
  moduleId: string | null;
  state: string;
  writeScope: string[];
}

export interface ModuleView {
  moduleId: string;
  name: string;
  writeScope: string[];
  dependsOn?: string[];
}

export interface TicketView {
  ticketId: string;
  title: string;
  state: string;
  assigneeAgentId: string;
  moduleId: string | null;
}

export interface MessageView {
  msgId: number;
  senderId: string;
  recipientId?: string | null;
  kind: string;
  stance: string | null;
  content: string;
}

export interface ThreadView {
  threadId: string;
  topic: string;
  state: string;
  debateRound: number;
  maxRounds: number;
  messages: MessageView[];
}

export interface DecisionView {
  decisionId: string;
  triggerReason?: string;
  title: string;
  summary: string;
  options: string[];
}

export interface RevisionView {
  revId: number;
  summary: string;
  sourceAgentId?: string | null;
}

export interface DeliverySummaryView {
  targetBranch: string;
  integrationBranch: string;
  filesChanged: string[];
  insertions: number;
  deletions: number;
  statText: string;
  diff: string;
}

export interface AgentInspectView {
  slotId: string;
  reasoningEffort: string | null;
  nativeSessionId: string | null;
  worktreePath: string | null;
  branchName: string | null;
  equippedSkills: string[];
  equippedMcps: string[];
  enabledPlugins: string[];
  customInstructions: string;
  recentActions: { summary: string; updatedAt: string }[];
  usage?: {
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cacheHitRate: number;
    costUsd: number;
  };
}

export interface HostInventoryView {
  skills: { id: string; name: string; path: string }[];
  mcpServers: { serverId: string }[];
}

export interface SnapshotView {
  run: {
    runId: string;
    goal: string;
    status: string;
    sourceBranch?: string;
    integrationBranch?: string;
    totalTokens: number;
    totalCostUsd: number;
  };
  modules?: ModuleView[];
  tickets?: TicketView[];
  agents: AgentView[];
  threads: ThreadView[];
  openDecisions: DecisionView[];
  revisions: RevisionView[];
  verification?: { configured: boolean; command: string | null; detectedFrom: string | null };
  agentActivity?: Record<string, { summary: string; updatedAt: string }>;
  agentInspect?: Record<string, AgentInspectView>;
  usageStats?: {
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    cacheHitRate: number;
    budgetLimitUsd: number;
  };
}

const TOOL_ACTION_LABEL: Record<string, string> = {
  read: "读取代码",
  write: "编写文件",
  edit: "修改代码",
  patch: "更新代码",
  pwsh: "运行命令",
  bash: "运行命令",
  glob: "检索文件",
  grep: "搜索代码",
  mcp__ai_team__propose_plan: "提交模块拆分方案",
  mcp__ai_team__run_verification: "执行隐藏验证测试",
  mcp__ai_team__submit_work: "提交代码进入审查",
  mcp__ai_team__submit_review: "提交代码审查结论",
  mcp__ai_team__signoff_qa: "签署 QA 验收结论",
  mcp__ai_team__report_bug: "提报缺陷并派发修复",
  mcp__ai_team__reply: "回复协作讨论",
  mcp__ai_team__ask: "发起协作问询",
  mcp__ai_team__write_handoff: "保存交接记录",
};

export function formatAgentDisplay(agentId: string): string {
  return formatAgentLabel(agentId);
}

function formatLiveActivity(agentId: string, kind: string, summary: string): string | null {
  if (!summary || kind === "usage") return null;
  if (summary.startsWith("tool_result:") || summary.startsWith("dsh session started:")) return null;
  const actor = formatAgentDisplay(agentId);
  if (summary.startsWith("tool_call:")) {
    const mapped = TOOL_ACTION_LABEL[summary.slice("tool_call:".length).trim()];
    return mapped ? `${actor}：${mapped}` : null;
  }
  if (kind === "done") return `${actor}：完成本轮工作`;
  if (kind === "error") return `${actor}：遇到异常，正在处理`;
  return null;
}

export function useLiveRoom(apiBaseUrl: string) {
  const [snapshot, setSnapshot] = useState<SnapshotView | null>(null);
  const [liveFeed, setLiveFeed] = useState<string[]>([]);
  const [expandedDiffRev, setExpandedDiffRev] = useState<number | null>(null);
  const [diffByRev, setDiffByRev] = useState<Record<number, string>>({});
  const [summaryDiff, setSummaryDiff] = useState<DeliverySummaryView | null>(null);
  const [inventory, setInventory] = useState<HostInventoryView>({ skills: [], mcpServers: [] });
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [starting, setStarting] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadLatest = async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/api/runs/latest`);
        const body = (await res.json()) as { snapshot?: SnapshotView | null };
        if (active && body.snapshot) setSnapshot(body.snapshot);
      } catch {
        // Host live room may not have an active run yet.
      }
    };
    void loadLatest();
    void fetch(`${apiBaseUrl}/api/host-inventory`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { skills?: HostInventoryView["skills"]; mcpServers?: HostInventoryView["mcpServers"] } | null) => {
        if (active && b) {
          setInventory({
            skills: Array.isArray(b.skills) ? b.skills : [],
            mcpServers: Array.isArray(b.mcpServers) ? b.mcpServers : [],
          });
        }
      })
      .catch(() => {});

    let es: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource(`${apiBaseUrl}/api/events`);
      es.addEventListener("snapshot", (ev: Event) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent<string>).data) as { snapshot?: SnapshotView };
          if (active && parsed.snapshot) {
            setSnapshot(parsed.snapshot);
            setStatusMsg("");
          }
        } catch {
          // Ignore malformed SSE frame.
        }
      });
      es.addEventListener("agent_event", (ev: Event) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent<string>).data) as {
            agentId?: string;
            event?: { kind?: string; summary?: string };
          };
          const line = formatLiveActivity(
            parsed.agentId ?? "成员",
            parsed.event?.kind ?? "",
            parsed.event?.summary ?? "",
          );
          if (active && line) setLiveFeed((prev) => [line, ...prev.slice(0, 24)]);
        } catch {
          // Ignore malformed SSE frame.
        }
      });
    }

    const pollTimer = setInterval(() => void loadLatest(), 4000);
    return () => {
      active = false;
      clearInterval(pollTimer);
      es?.close();
    };
  }, [apiBaseUrl]);

  const postAction = async (
    url: string,
    opts: {
      body?: Record<string, unknown>;
      pendingMsg?: string;
      okMsg: string;
      failPrefix: string;
      fallbackError?: string;
    },
  ): Promise<boolean> => {
    if (opts.pendingMsg) setStatusMsg(opts.pendingMsg);
    try {
      const res = await fetch(url, {
        method: "POST",
        ...(opts.body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(opts.body) }
          : {}),
      });
      const data = (await res.json()) as { ok?: boolean; snapshot?: SnapshotView; error?: string };
      if (data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        setStatusMsg(opts.okMsg);
        return true;
      }
      setStatusMsg(`${opts.failPrefix}：${data.error ?? opts.fallbackError ?? "未知错误"}`);
      return false;
    } catch (err) {
      setStatusMsg(`${opts.failPrefix}：${String(err)}`);
      return false;
    }
  };

  const runUrl = (suffix: string) =>
    `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot!.run.runId)}${suffix}`;

  const toggleDiff = async (revId: number) => {
    if (!snapshot) return;
    if (expandedDiffRev === revId) {
      setExpandedDiffRev(null);
      return;
    }
    setExpandedDiffRev(revId);
    if (diffByRev[revId] !== undefined) return;
    try {
      const res = await fetch(runUrl(`/revisions/${revId}/diff`));
      const body = (await res.json()) as { ok?: boolean; diff?: string };
      setDiffByRev((prev) => ({
        ...prev,
        [revId]: body.ok ? (body.diff || "（该版本无代码文本改动）") : "（暂无法读取改动详情）",
      }));
    } catch (err) {
      setDiffByRev((prev) => ({ ...prev, [revId]: `读取失败：${String(err)}` }));
    }
  };

  const quickStart = async (repoRoot: string, goal: string) => {
    if (!repoRoot || !goal) {
      setStatusMsg("请填写项目 Git 目录和要完成的任务描述。");
      return;
    }
    setStarting(true);
    try {
      await postAction(`${apiBaseUrl}/api/runs/start`, {
        body: { repoRoot, goal },
        pendingMsg: "正在启动团队，架构师即将开始分析项目...",
        okMsg: "已启动，正在实时同步成员进展。",
        failPrefix: "启动失败",
        fallbackError: "请确认目录是有效的 Git 仓库",
      });
    } finally {
      setStarting(false);
    }
  };

  const recoverRun = async (repoRoot: string) => {
    if (!repoRoot) {
      setStatusMsg("请先填写项目 Git 目录，再尝试恢复上次未完成任务。");
      return;
    }
    setStarting(true);
    setStatusMsg("正在检查并恢复未完成任务...");
    try {
      const res = await fetch(`${apiBaseUrl}/api/runs/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoRoot }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        recovered?: boolean;
        snapshot?: SnapshotView;
        error?: string;
      };
      if (data.ok && data.recovered && data.snapshot) {
        setSnapshot(data.snapshot);
        setStatusMsg("已恢复上次未完成任务，随时可以继续推进。");
      } else if (data.ok) {
        setStatusMsg("该仓库当前没有可恢复的未完成任务。");
      } else {
        setStatusMsg(`恢复失败：${data.error ?? "未知错误"}`);
      }
    } catch (err) {
      setStatusMsg(`恢复失败：${String(err)}`);
    } finally {
      setStarting(false);
    }
  };

  const toggleSummaryDiff = async () => {
    if (!snapshot) return;
    if (summaryDiff) {
      setSummaryDiff(null);
      return;
    }
    try {
      const res = await fetch(runUrl("/delivery-diff"));
      const body = (await res.json()) as { ok?: boolean } & Partial<DeliverySummaryView>;
      if (body.ok) {
        setSummaryDiff({
          targetBranch: body.targetBranch ?? snapshot.run.sourceBranch ?? "main",
          integrationBranch: body.integrationBranch ?? snapshot.run.integrationBranch ?? "team/integration",
          filesChanged: body.filesChanged ?? [],
          insertions: body.insertions ?? 0,
          deletions: body.deletions ?? 0,
          statText: body.statText ?? "",
          diff: body.diff ?? "",
        });
      }
    } catch (err) {
      setStatusMsg(`读取总 Diff 失败：${String(err)}`);
    }
  };

  const resetView = () => {
    setSnapshot(null);
    setLiveFeed([]);
    setSummaryDiff(null);
    setStatusMsg("");
  };

  const clearSummaryDiff = () => setSummaryDiff(null);

  return {
    snapshot,
    liveFeed,
    expandedDiffRev,
    diffByRev,
    summaryDiff,
    inventory,
    statusMsg,
    starting,
    runUrl,
    postAction,
    toggleDiff,
    toggleSummaryDiff,
    clearSummaryDiff,
    quickStart,
    recoverRun,
    resetView,
  };
}
