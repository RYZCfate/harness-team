/** Clean user-facing DeepSeek Harness left-sidebar Live Collaboration Room (TSX). */

import React, { useEffect, useState } from "react";

interface AgentView {
  agentId: string;
  role: string;
  moduleId: string | null;
  state: string;
  writeScope: string[];
}

interface MessageView {
  msgId: number;
  senderId: string;
  kind: string;
  stance: string | null;
  content: string;
  basedOnRevId: number;
}

interface ThreadView {
  threadId: string;
  topic: string;
  state: string;
  debateRound: number;
  maxRounds: number;
  messages: MessageView[];
}

interface DecisionView {
  decisionId: string;
  triggerReason: string;
  title: string;
  summary: string;
  options: string[];
}

interface RevisionView {
  revId: number;
  gitSha: string;
  summary: string;
  sourceAgentId: string | null;
}

interface SnapshotView {
  run: {
    runId: string;
    goal: string;
    status: string;
    contractEpoch: number;
    integrationBranch: string;
    totalTokens: number;
    totalCostUsd: number;
  };
  agents: AgentView[];
  threads: ThreadView[];
  openDecisions: DecisionView[];
  revisions: RevisionView[];
}

export interface LiveCollabRoomProps {
  apiBaseUrl?: string;
}

const DEFAULT_API_BASE = "http://127.0.0.1:18471";

const RUN_STATUS_LABEL: Record<string, string> = {
  bootstrapping: "准备中",
  awaiting_plan: "等待确认方案",
  running: "进行中",
  paused: "已暂停",
  awaiting_delivery: "验收完成 · 待交付",
  delivered: "已交付",
  stopped: "已停止",
  failed: "执行异常",
};

const ROLE_LABEL: Record<string, string> = {
  architect: "架构师",
  developer: "开发",
  qa: "测试",
  reviewer: "审查",
  bugfix: "修复",
};

const AGENT_STATE_LABEL: Record<string, string> = {
  Idle: "待命",
  Working: "工作中",
  Waiting: "等待回复",
  Blocked_Human: "等待您确认",
  Paused: "已暂停",
  Error: "异常",
};

const OPTION_LABEL: Record<string, string> = {
  approve_plan: "批准方案并开始开发",
  reject_plan: "退回并按意见重画",
  adopt_option_a: "采用方案 A",
  adopt_option_b: "采用方案 B",
  human_ruling: "按我的意见执行",
  grant_two_more_rounds: "允许继续讨论 2 轮",
  retry_with_guidance: "按意见重试",
  rollback_and_retry: "回退后重试",
  cancel_ticket: "取消该任务",
  raise_budget_and_resume: "放宽预算并继续",
  stop_run: "停止任务",
};

const STANCE_LABEL: Record<string, string> = {
  proposal: "提议",
  agree: "赞成",
  disagree: "异议",
  neutral: "说明",
};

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

function formatAgentDisplay(agentId: string): string {
  if (agentId === "human") return "我";
  if (agentId === "system") return "系统";
  if (agentId.startsWith("architect")) return "架构师";
  if (agentId.startsWith("qa")) return "测试";
  if (agentId.startsWith("reviewer")) return "审查";
  const devMatch = /^dev-(.+)-\d+$/.exec(agentId);
  if (devMatch?.[1]) return `开发 · ${devMatch[1]}`;
  return agentId;
}

function formatLiveActivity(agentId: string, kind: string, summary: string): string | null {
  if (!summary) return null;
  if (kind === "usage") return null;
  if (summary.startsWith("tool_result:") || summary.startsWith("dsh session started:")) return null;
  const actor = formatAgentDisplay(agentId);
  if (summary.startsWith("tool_call:")) {
    const toolName = summary.slice("tool_call:".length).trim();
    const mapped = TOOL_ACTION_LABEL[toolName];
    if (!mapped) return null;
    return `${actor}：${mapped}`;
  }
  if (kind === "done") return `${actor}：完成本轮工作`;
  if (kind === "error") return `${actor}：遇到异常，正在处理`;
  return null;
}

function cleanUserMessage(raw: string): string {
  return raw
    .replace(/\n?When done, call submit_review\([^)]*\)\.?/g, "")
    .replace(/^Review request for review_id=[^\s]+ \((commit [a-f0-9]+)\):\s*/i, "提交审核（$1）：")
    .replace(/^\[QA-[a-f0-9]+\]\s*/i, "")
    .trim();
}

function cleanDecisionTitle(title: string): string {
  if (title === "Approve Architecture & Dynamic Module Plan") return "请确认模块拆分方案";
  return title;
}

function cleanRevisionSummary(summary: string): string {
  if (summary === "Initial integration baseline") return "初始基线版本";
  return summary;
}

export function LiveCollabRoom({ apiBaseUrl = DEFAULT_API_BASE }: LiveCollabRoomProps) {
  const [snapshot, setSnapshot] = useState<SnapshotView | null>(null);
  const [liveFeed, setLiveFeed] = useState<string[]>([]);
  const [guidanceByDecision, setGuidanceByDecision] = useState<Record<string, string>>({});
  const [interjectByThread, setInterjectByThread] = useState<Record<string, string>>({});
  const [expandedDiffRev, setExpandedDiffRev] = useState<number | null>(null);
  const [diffByRev, setDiffByRev] = useState<Record<number, string>>({});
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [quickRepo, setQuickRepo] = useState<string>("");
  const [quickGoal, setQuickGoal] = useState<string>("");
  const [starting, setStarting] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadLatest = async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/api/runs/latest`);
        const body = (await res.json()) as { active?: boolean; snapshot?: SnapshotView | null };
        if (active && body.snapshot) setSnapshot(body.snapshot);
      } catch {
        // Host live room may not have an active run yet.
      }
    };
    void loadLatest();

    let es: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource(`${apiBaseUrl}/api/events`);
      es.addEventListener("snapshot", (ev: Event) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent<string>).data) as {
            snapshot?: SnapshotView;
          };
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
          if (active && line) {
            setLiveFeed((prev) => [line, ...prev.slice(0, 24)]);
          }
        } catch {
          // Ignore malformed SSE frame.
        }
      });
    }

    const pollTimer = setInterval(() => {
      void loadLatest();
    }, 4000);

    return () => {
      active = false;
      clearInterval(pollTimer);
      es?.close();
    };
  }, [apiBaseUrl]);

  const callRunControl = async (action: "pause" | "resume" | "stop", label: string) => {
    if (!snapshot) return;
    setStatusMsg(`正在${label}...`);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot.run.runId)}/${action}`,
        { method: "POST" },
      );
      const body = (await res.json()) as { ok?: boolean; snapshot?: SnapshotView; error?: string };
      if (body.ok && body.snapshot) {
        setSnapshot(body.snapshot);
        setStatusMsg(`已${label}`);
      } else {
        setStatusMsg(`${label}失败：${body.error ?? "未知错误"}`);
      }
    } catch (err) {
      setStatusMsg(`${label}失败：${String(err)}`);
    }
  };

  const handleToggleDiff = async (revId: number) => {
    if (!snapshot) return;
    if (expandedDiffRev === revId) {
      setExpandedDiffRev(null);
      return;
    }
    setExpandedDiffRev(revId);
    if (diffByRev[revId] !== undefined) return;
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot.run.runId)}/revisions/${revId}/diff`,
      );
      const body = (await res.json()) as { ok?: boolean; diff?: string };
      setDiffByRev((prev) => ({
        ...prev,
        [revId]: body.ok ? (body.diff || "（该版本无代码文本改动）") : "（暂无法读取改动详情）",
      }));
    } catch (err) {
      setDiffByRev((prev) => ({ ...prev, [revId]: `读取失败：${String(err)}` }));
    }
  };

  const handleResolveDecision = async (decisionId: string, option: string) => {
    if (!snapshot) return;
    setStatusMsg("正在提交您的决定...");
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot.run.runId)}/decisions/${encodeURIComponent(decisionId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            option,
            guidance: guidanceByDecision[decisionId] ?? "",
            background: true,
          }),
        },
      );
      const body = (await res.json()) as { ok?: boolean; snapshot?: SnapshotView; error?: string };
      if (body.ok && body.snapshot) {
        setSnapshot(body.snapshot);
        setStatusMsg("已生效，相关成员继续工作中。");
      } else {
        setStatusMsg(`提交失败：${body.error ?? "未知错误"}`);
      }
    } catch (err) {
      setStatusMsg(`请求失败：${String(err)}`);
    }
  };

  const handleInterject = async (threadId: string) => {
    if (!snapshot) return;
    const content = (interjectByThread[threadId] ?? "").trim();
    if (!content) return;
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot.run.runId)}/interject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ threadId, content }),
        },
      );
      const body = (await res.json()) as { ok?: boolean; snapshot?: SnapshotView };
      if (body.ok && body.snapshot) {
        setSnapshot(body.snapshot);
        setInterjectByThread((prev) => ({ ...prev, [threadId]: "" }));
        setStatusMsg("已发送您的指导意见。");
      }
    } catch (err) {
      setStatusMsg(`发送失败：${String(err)}`);
    }
  };

  const handleDeliver = async () => {
    if (!snapshot) return;
    setStatusMsg("正在交付并合并到主分支...");
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/runs/${encodeURIComponent(snapshot.run.runId)}/deliver`,
        { method: "POST" },
      );
      const body = (await res.json()) as {
        ok?: boolean;
        snapshot?: SnapshotView;
        error?: string;
      };
      if (body.ok && body.snapshot) {
        setSnapshot(body.snapshot);
        setStatusMsg("交付完成，代码已合入主分支。");
      } else {
        setStatusMsg(`交付失败：${body.error ?? "当前目录有未保存的本地修改"}`);
      }
    } catch (err) {
      setStatusMsg(`交付失败：${String(err)}`);
    }
  };

  const handleQuickStart = async () => {
    const repoRoot = quickRepo.trim();
    const goal = quickGoal.trim();
    if (!repoRoot || !goal) {
      setStatusMsg("请填写项目 Git 目录和要完成的任务描述。");
      return;
    }
    setStarting(true);
    setStatusMsg("正在启动团队，架构师即将开始分析项目...");
    try {
      const res = await fetch(`${apiBaseUrl}/api/runs/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoRoot, goal }),
      });
      const body = (await res.json()) as { ok?: boolean; snapshot?: SnapshotView; error?: string };
      if (body.ok && body.snapshot) {
        setSnapshot(body.snapshot);
        setStatusMsg("已启动，正在实时同步成员进展。");
      } else {
        setStatusMsg(`启动失败：${body.error ?? "请确认目录是有效的 Git 仓库"}`);
      }
    } catch (err) {
      setStatusMsg(`启动失败：${String(err)}`);
    } finally {
      setStarting(false);
    }
  };

  if (!snapshot) {
    return (
      <div style={{ maxWidth: "760px", margin: "0 auto", padding: "32px 24px", display: "flex", flexDirection: "column", gap: "20px" }}>
        <div>
          <h2 style={{ margin: "0 0 6px 0", fontSize: "20px" }}>AI 团队协作室</h2>
          <p style={{ margin: 0, fontSize: "13px", opacity: 0.72, lineHeight: 1.6 }}>
            你可以在任意会话中直接用自然语言让 AI 团队接管开发，也可以在这里发起或恢复协作任务；启动后将实时展示分工进度、讨论记录、代码变动与验收结果。
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "10px",
          }}
        >
          {[
            ["1. 架构拆分", "划清模块边界与接口，确认后开工"],
            ["2. 隔离开发", "各模块独立工作区并行修改，防互踩"],
            ["3. 独立验收", "自动运行测试并由独立 QA 复核"],
            ["4. 确认交付", "查看代码差异，由你点头合入主分支"],
          ].map(([title, desc]) => (
            <div
              key={title}
              style={{
                padding: "12px",
                borderRadius: "10px",
                border: "1px solid rgba(128,128,128,0.18)",
                background: "rgba(128,128,128,0.03)",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>{title}</div>
              <div style={{ fontSize: "12px", opacity: 0.72, lineHeight: 1.45 }}>{desc}</div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            padding: "16px 18px",
            borderRadius: "12px",
            border: "1px solid rgba(128,128,128,0.22)",
          }}
        >
          <div style={{ fontSize: "14px", fontWeight: 600 }}>快速发起团队协作</div>
          <input
            type="text"
            placeholder="项目目录（本地 Git 仓库路径）"
            value={quickRepo}
            onChange={(e: { target: { value: string } }) => setQuickRepo(e.target.value)}
            style={{
              height: "34px",
              padding: "0 10px",
              borderRadius: "8px",
              border: "1px solid rgba(128,128,128,0.28)",
              background: "transparent",
              color: "inherit",
              fontSize: "13px",
            }}
          />
          <textarea
            rows={3}
            placeholder="描述你想让团队完成的功能或改造目标..."
            value={quickGoal}
            onChange={(e: { target: { value: string } }) => setQuickGoal(e.target.value)}
            style={{
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid rgba(128,128,128,0.28)",
              background: "transparent",
              color: "inherit",
              fontSize: "13px",
              resize: "vertical",
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              disabled={starting}
              onClick={() => void handleQuickStart()}
              style={{
                padding: "7px 16px",
                borderRadius: "8px",
                border: "none",
                background: "#2563eb",
                color: "#fff",
                fontWeight: 600,
                fontSize: "13px",
                cursor: starting ? "wait" : "pointer",
              }}
            >
              {starting ? "正在启动..." : "启动 AI 团队"}
            </button>
            {statusMsg ? <span style={{ fontSize: "12px", opacity: 0.78 }}>{statusMsg}</span> : null}
          </div>
        </div>
      </div>
    );
  }

  const isRunning = snapshot.run.status === "running";
  const isPaused = snapshot.run.status === "paused";
  const isTerminal =
    snapshot.run.status === "delivered" ||
    snapshot.run.status === "stopped" ||
    snapshot.run.status === "failed";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "18px 22px",
        height: "100%",
        overflowY: "auto",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          padding: "14px 16px",
          borderRadius: "12px",
          border: "1px solid rgba(128,128,128,0.22)",
        }}
      >
        <div style={{ flex: "1 1 360px", minWidth: 0 }}>
          <strong
            style={{
              fontSize: "15px",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
            title={snapshot.run.goal}
          >
            {snapshot.run.goal}
          </strong>
          <div style={{ fontSize: "12px", opacity: 0.72, marginTop: "4px" }}>
            {RUN_STATUS_LABEL[snapshot.run.status] ?? snapshot.run.status} · 已消耗{" "}
            {snapshot.run.totalTokens.toLocaleString()} tokens
            {snapshot.run.totalCostUsd > 0 ? ` ($${snapshot.run.totalCostUsd.toFixed(3)})` : ""}
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {isRunning ? (
            <button
              type="button"
              onClick={() => void callRunControl("pause", "暂停")}
              style={{
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(217,119,6,0.5)",
                background: "rgba(217,119,6,0.12)",
                color: "inherit",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              暂停
            </button>
          ) : null}
          {isPaused ? (
            <button
              type="button"
              onClick={() => void callRunControl("resume", "继续")}
              style={{
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(37,99,235,0.5)",
                background: "rgba(37,99,235,0.12)",
                color: "inherit",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              继续
            </button>
          ) : null}
          {!isTerminal ? (
            <button
              type="button"
              onClick={() => void callRunControl("stop", "停止")}
              style={{
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(220,38,38,0.45)",
                background: "rgba(220,38,38,0.10)",
                color: "#dc2626",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              停止任务
            </button>
          ) : null}
          {snapshot.run.status === "awaiting_delivery" ? (
            <button
              type="button"
              onClick={handleDeliver}
              style={{
                padding: "7px 16px",
                borderRadius: "8px",
                border: "none",
                background: "#16a34a",
                color: "#fff",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              确认交付至主分支
            </button>
          ) : null}
          {isTerminal ? (
            <button
              type="button"
              onClick={() => {
                setSnapshot(null);
                setLiveFeed([]);
                setStatusMsg("");
              }}
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                border: "1px solid rgba(128,128,128,0.35)",
                background: "transparent",
                color: "inherit",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              新建任务
            </button>
          ) : null}
        </div>
      </div>

      {statusMsg ? (
        <div style={{ fontSize: "13px", color: "#2563eb", fontWeight: 500 }}>{statusMsg}</div>
      ) : null}

      {snapshot.openDecisions.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <strong style={{ fontSize: "14px" }}>待您确认 ({snapshot.openDecisions.length})</strong>
          {snapshot.openDecisions.map((d) => (
            <div
              key={d.decisionId}
              style={{
                padding: "14px",
                borderRadius: "10px",
                border: "1px solid rgba(234,88,12,0.45)",
                background: "rgba(234,88,12,0.06)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <strong>{cleanDecisionTitle(d.title)}</strong>
              <div style={{ fontSize: "13px", opacity: 0.85 }}>{d.summary}</div>
              <input
                type="text"
                placeholder="可选：补充您的修改意见或指导方向"
                value={guidanceByDecision[d.decisionId] ?? ""}
                onChange={(e: { target: { value: string } }) =>
                  setGuidanceByDecision((prev) => ({ ...prev, [d.decisionId]: e.target.value }))
                }
                style={{
                  padding: "7px 10px",
                  borderRadius: "8px",
                  border: "1px solid rgba(128,128,128,0.3)",
                  background: "transparent",
                  color: "inherit",
                }}
              />
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {d.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleResolveDecision(d.decisionId, opt)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(37,99,235,0.4)",
                      background: "rgba(37,99,235,0.1)",
                      color: "inherit",
                      cursor: "pointer",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    {OPTION_LABEL[opt] ?? opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "16px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <strong style={{ fontSize: "14px" }}>团队成员</strong>
          {snapshot.agents.map((ag) => (
            <div
              key={ag.agentId}
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid rgba(128,128,128,0.22)",
                fontSize: "12px",
              }}
            >
              <div style={{ fontWeight: 600 }}>
                {ROLE_LABEL[ag.role] ?? ag.role}
                {ag.moduleId ? ` · ${ag.moduleId}` : ""}{" "}
                <span style={{ opacity: 0.65, fontWeight: 400 }}>
                  ({AGENT_STATE_LABEL[ag.state] ?? ag.state})
                </span>
              </div>
              {ag.writeScope.length > 0 ? (
                <div style={{ opacity: 0.65, marginTop: "3px", wordBreak: "break-all" }}>
                  负责目录：{ag.writeScope.join("、")}
                </div>
              ) : null}
            </div>
          ))}
          {liveFeed.length > 0 ? (
            <div
              style={{
                padding: "10px",
                borderRadius: "10px",
                border: "1px solid rgba(128,128,128,0.2)",
                fontSize: "11px",
                maxHeight: "180px",
                overflowY: "auto",
              }}
            >
              {liveFeed.map((line, i) => (
                <div key={i} style={{ marginBottom: "3px" }}>
                  {line}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
          {snapshot.revisions.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <strong style={{ fontSize: "14px" }}>已完成变更 ({snapshot.revisions.length})</strong>
              {snapshot.revisions.map((rev) => (
                <div
                  key={rev.revId}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: "1px solid rgba(128,128,128,0.22)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      fontSize: "12px",
                    }}
                  >
                    <span>
                      <strong>版本 {rev.revId}</strong> · {cleanRevisionSummary(rev.summary)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleDiff(rev.revId)}
                      style={{
                        padding: "3px 9px",
                        borderRadius: "6px",
                        border: "1px solid rgba(128,128,128,0.3)",
                        background: "transparent",
                        color: "inherit",
                        fontSize: "11px",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      {expandedDiffRev === rev.revId ? "收起改动" : "查看改动"}
                    </button>
                  </div>
                  {expandedDiffRev === rev.revId ? (
                    <pre
                      style={{
                        margin: 0,
                        padding: "8px 10px",
                        borderRadius: "8px",
                        background: "rgba(0,0,0,0.06)",
                        fontSize: "11px",
                        overflowX: "auto",
                        maxHeight: "260px",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {diffByRev[rev.revId] ?? "正在加载..."}
                    </pre>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <strong style={{ fontSize: "14px" }}>团队讨论记录 ({snapshot.threads.length})</strong>
          {snapshot.threads.length === 0 ? (
            <div style={{ fontSize: "13px", opacity: 0.7 }}>成员尚未发起讨论…</div>
          ) : null}
          {snapshot.threads.map((th) => (
            <div
              key={th.threadId}
              style={{
                padding: "12px 14px",
                borderRadius: "10px",
                border: "1px solid rgba(128,128,128,0.22)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                <strong>{th.topic}</strong>
                {th.debateRound > 0 ? (
                  <span style={{ opacity: 0.65 }}>
                    第 {th.debateRound}/{th.maxRounds} 轮
                  </span>
                ) : null}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {th.messages.map((m) => (
                  <div
                    key={m.msgId}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background:
                        m.senderId === "human"
                          ? "rgba(37,99,235,0.10)"
                          : "rgba(128,128,128,0.06)",
                      fontSize: "13px",
                    }}
                  >
                    <div style={{ fontSize: "11px", opacity: 0.7, marginBottom: "2px" }}>
                      <strong>{formatAgentDisplay(m.senderId)}</strong>
                      {m.stance && STANCE_LABEL[m.stance] ? ` · ${STANCE_LABEL[m.stance]}` : ""}
                    </div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{cleanUserMessage(m.content)}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  placeholder="直接插话指导..."
                  value={interjectByThread[th.threadId] ?? ""}
                  onChange={(e: { target: { value: string } }) =>
                    setInterjectByThread((prev) => ({ ...prev, [th.threadId]: e.target.value }))
                  }
                  style={{
                    flex: 1,
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(128,128,128,0.28)",
                    background: "transparent",
                    color: "inherit",
                    fontSize: "13px",
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleInterject(th.threadId)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  发送
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
