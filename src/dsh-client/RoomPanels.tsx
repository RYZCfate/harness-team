/** Presentational panels for `LiveCollabRoom` (stage bar, onboarding, decisions, modules, diffs, threads). */

import React, { useEffect, useRef, useState } from "react";

import {
  AGENT_STATE_LABELS,
  ROLE_LABELS,
  RUN_STATUS_LABELS,
  TICKET_STATE_LABELS,
  buildWorkGroupStream,
  computeStageIndex,
  countVerifiedRevisions,
  formatDecisionOption,
  formatDecisionTitle,
  isBaselineRevision,
} from "../runtime/presentation.js";
import { avatarPillStyle, boxStyle, btnStyle, cardStyle, colStyle, inputStyle, textareaStyle } from "./styles.js";
import {
  formatAgentDisplay,
  type AgentInspectView,
  type AgentView,
  type DecisionView,
  type DeliverySummaryView,
  type HostInventoryView,
  type ModuleView,
  type RevisionView,
  type SnapshotView,
  type ThreadView,
  type TicketView,
} from "./useLiveRoom.js";

const STAGE_NAMES = ["方案设计", "并行开发", "隐藏验收与 QA", "审阅与交付"];

export function StageProgressBar({ snapshot }: { snapshot: SnapshotView }) {
  const stageIdx = computeStageIndex(snapshot);
  return (
    <div style={{ ...boxStyle, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
      {STAGE_NAMES.map((name, i) => {
        const done = i < stageIdx;
        const active = i === stageIdx;
        return (
          <div key={name} style={{ display: "flex", alignItems: "center", gap: "8px", flex: i < STAGE_NAMES.length - 1 ? "1 1 auto" : "0 0 auto" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "12px", fontWeight: active ? 650 : 550, opacity: !done && !active ? 0.55 : 1, whiteSpace: "nowrap" }}>
              <span
                style={{
                  width: "17px",
                  height: "17px",
                  borderRadius: "50%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "10px",
                  fontWeight: 700,
                  background: done ? "#15803d" : active ? "rgba(15,118,110,0.14)" : "transparent",
                  border: done ? "1px solid #15803d" : active ? "1px solid #0f766e" : "1px solid rgba(128,128,128,0.32)",
                  color: done ? "#fff" : active ? "#0f766e" : "inherit",
                }}
              >
                {done ? "✓" : i + 1}
              </span>
              <span>{name}</span>
            </div>
            {i < STAGE_NAMES.length - 1 ? (
              <div style={{ flex: 1, height: "1px", minWidth: "14px", background: done ? "rgba(21,128,61,0.45)" : "rgba(128,128,128,0.22)" }} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function RoomEmptyState(props: {
  quickRepo: string;
  quickGoal: string;
  starting: boolean;
  statusMsg: string;
  onRepoChange: (v: string) => void;
  onGoalChange: (v: string) => void;
  onStart: () => void;
  onRecover: () => void;
}) {
  return (
    <div style={{ maxWidth: "760px", margin: "0 auto", padding: "32px 24px", ...colStyle("20px") }}>
      <div>
        <h2 style={{ margin: "0 0 6px 0", fontSize: "20px" }}>AI 团队协作室</h2>
        <p style={{ margin: 0, fontSize: "13px", opacity: 0.72, lineHeight: 1.6 }}>
          你可以在任意会话中直接用自然语言让 AI 团队接管开发，也可以在这里发起或恢复协作任务；启动后将实时展示分工进度、讨论要点、代码变动与验收结果。
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "10px" }}>
        {[
          ["1. 架构拆分", "划清模块边界与接口，确认后开工"],
          ["2. 隔离开发", "各模块独立工作区并行修改，防互踩"],
          ["3. 独立验收", "自动运行测试并由独立 QA 复核"],
          ["4. 确认交付", "查看代码差异，由你点头合入主分支"],
        ].map(([title, desc]) => (
          <div key={title} style={{ padding: "12px", borderRadius: "10px", border: "1px solid rgba(128,128,128,0.18)", background: "rgba(128,128,128,0.03)" }}>
            <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>{title}</div>
            <div style={{ fontSize: "12px", opacity: 0.72, lineHeight: 1.45 }}>{desc}</div>
          </div>
        ))}
      </div>
      <div style={cardStyle}>
        <div style={{ fontSize: "14px", fontWeight: 600 }}>快速发起或恢复团队协作</div>
        <input
          type="text"
          placeholder="项目目录（本地 Git 仓库路径）"
          value={props.quickRepo}
          onChange={(e: { target: { value: string } }) => props.onRepoChange(e.target.value)}
          style={inputStyle}
        />
        <textarea
          rows={3}
          placeholder="描述你想让团队完成的功能或改造目标..."
          value={props.quickGoal}
          onChange={(e: { target: { value: string } }) => props.onGoalChange(e.target.value)}
          style={textareaStyle}
        />
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={props.starting}
            onClick={props.onStart}
            style={btnStyle("primary", { padding: "7px 16px", fontSize: "13px", cursor: props.starting ? "wait" : "pointer" })}
          >
            {props.starting ? "处理中..." : "启动 AI 团队"}
          </button>
          <button
            type="button"
            disabled={props.starting}
            onClick={props.onRecover}
            style={btnStyle("ghost", { padding: "7px 14px", fontSize: "13px" })}
          >
            恢复上次未完成任务
          </button>
          {props.statusMsg ? <span style={{ fontSize: "12px", opacity: 0.78 }}>{props.statusMsg}</span> : null}
        </div>
      </div>
    </div>
  );
}

export function RunHeaderBar(props: {
  run: SnapshotView["run"];
  revisions: RevisionView[];
  verification?: SnapshotView["verification"];
  usageStats?: SnapshotView["usageStats"];
  onControl: (action: "pause" | "resume" | "stop", label: string) => void;
  onDeliver: () => void;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState<"stop" | "deliver" | null>(null);
  const { run, revisions, verification, usageStats } = props;
  const isTerminal = run.status === "delivered" || run.status === "stopped" || run.status === "failed";
  const verifiedCount = countVerifiedRevisions(revisions);
  const hitPct =
    usageStats && usageStats.inputTokens > 0 ? Math.round(usageStats.cacheHitRate * 100) : null;
  const budgetLim = usageStats?.budgetLimitUsd ?? 10;
  const costPct = budgetLim > 0 ? Math.min(100, Math.round((run.totalCostUsd / budgetLim) * 100)) : 0;
  return (
    <div style={{ ...boxStyle, borderRadius: "12px", padding: "14px 16px", ...colStyle("10px") }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ flex: "1 1 360px", minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px", fontSize: "11px" }}>
            <span style={{ padding: "2px 7px", borderRadius: "6px", background: "rgba(128,128,128,0.13)", fontWeight: 600 }}>
              {RUN_STATUS_LABELS[run.status] ?? run.status}
            </span>
            <span style={{ opacity: 0.6, fontFamily: "ui-monospace, Consolas, monospace" }}>{run.integrationBranch ?? "team/integration"}</span>
          </div>
          <strong style={{ fontSize: "14.5px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }} title={run.goal}>
            {run.goal}
          </strong>
        </div>
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
          {run.status === "running" ? <button type="button" onClick={() => { setConfirming(null); props.onControl("pause", "暂停"); }} style={btnStyle("ghost")}>暂停</button> : null}
          {run.status === "paused" ? <button type="button" onClick={() => { setConfirming(null); props.onControl("resume", "继续"); }} style={btnStyle("primary")}>继续</button> : null}
          {!isTerminal ? <button type="button" onClick={() => setConfirming("stop")} style={btnStyle("danger")}>停止</button> : null}
          {run.status === "awaiting_delivery" ? <button type="button" onClick={() => setConfirming("deliver")} style={btnStyle("primary", { padding: "6px 15px" })}>确认交付至主分支</button> : null}
          {isTerminal ? <button type="button" onClick={props.onReset} style={btnStyle("ghost", { padding: "6px 14px" })}>新建任务</button> : null}
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.15)", fontSize: "11.5px", opacity: 0.82, fontVariantNumeric: "tabular-nums" }}>
        <span>已验收 <strong>{verifiedCount}</strong> 版</span>
        {verification ? (
          <span style={{ color: verification.configured ? "#15803d" : "#b45309" }}>
            ● {verification.configured && verification.command ? `验收 ${verification.command}` : "未检测到测试命令（仅代码审查）"}
          </span>
        ) : null}
        {hitPct !== null ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            KV 缓存 <strong>{hitPct}%</strong>
            <span style={{ width: "40px", height: "5px", borderRadius: "999px", background: "rgba(128,128,128,0.22)", overflow: "hidden", display: "inline-block" }}>
              <span style={{ display: "block", height: "100%", width: `${Math.min(100, hitPct)}%`, background: hitPct >= 50 ? "#15803d" : "#d97706" }} />
            </span>
          </span>
        ) : null}
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <strong>{run.totalTokens.toLocaleString()}</strong> tok
          {run.totalCostUsd > 0 ? ` · $${run.totalCostUsd.toFixed(3)} / $${budgetLim.toFixed(0)}` : ""}
          {run.totalCostUsd > 0 ? (
            <span style={{ width: "40px", height: "5px", borderRadius: "999px", background: "rgba(128,128,128,0.22)", overflow: "hidden", display: "inline-block" }}>
              <span style={{ display: "block", height: "100%", width: `${costPct}%`, background: costPct >= 75 ? "#d97706" : "#15803d" }} />
            </span>
          ) : null}
        </span>
      </div>
      {confirming === "stop" ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", padding: "8px 10px", borderRadius: "8px", background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.35)", fontSize: "12px" }}>
          <span><strong>确认停止当前任务？</strong>将中止进行中的轮次（已有集成分支记录会保留）。</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="button" onClick={() => setConfirming(null)} style={btnStyle("ghost", { padding: "4px 10px" })}>取消</button>
            <button type="button" onClick={() => { setConfirming(null); props.onControl("stop", "停止"); }} style={btnStyle("danger", { padding: "4px 10px" })}>确认停止</button>
          </div>
        </div>
      ) : null}
      {confirming === "deliver" ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", padding: "8px 10px", borderRadius: "8px", background: "rgba(22,163,74,0.09)", border: "1px solid rgba(22,163,74,0.38)", fontSize: "12px" }}>
          <span><strong>确认合并交付到主分支 {run.sourceBranch ?? "main"}？</strong>请确认已审阅改动且本地工作区干净。</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="button" onClick={() => setConfirming(null)} style={btnStyle("ghost", { padding: "4px 10px" })}>先看改动</button>
            <button type="button" onClick={() => { setConfirming(null); props.onDeliver(); }} style={btnStyle("success", { padding: "4px 10px" })}>确认合并</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DecisionCardList(props: {
  decisions: DecisionView[];
  modules: ModuleView[];
  verification?: SnapshotView["verification"];
  guidanceByDecision: Record<string, string>;
  onGuidanceChange: (id: string, val: string) => void;
  onResolve: (id: string, opt: string, extra?: { verificationCommand?: string }) => void;
}) {
  const [verifyCmdDraft, setVerifyCmdDraft] = useState<string>("");
  if (props.decisions.length === 0) return null;
  return (
    <div style={colStyle("10px")}>
      <strong style={{ fontSize: "14px" }}>待您确认 ({props.decisions.length})</strong>
      {props.decisions.map((d) => (
        <div key={d.decisionId} style={{ padding: "14px", borderRadius: "10px", border: "1px solid rgba(234,88,12,0.45)", background: "rgba(234,88,12,0.06)", ...colStyle("8px") }}>
          <strong>{formatDecisionTitle(d.title)}</strong>
          <div style={{ fontSize: "13px", opacity: 0.85 }}>{d.summary}</div>
          {d.triggerReason === "plan_approval" && props.modules.length > 0 ? (
            <div style={{ ...colStyle("4px"), padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.06)", fontSize: "12px" }}>
              {props.modules.map((m) => (
                <div key={m.moduleId}>
                  <strong>{m.name}</strong> ({m.moduleId})：写权限 <code>{m.writeScope.join("、")}</code>
                  {m.dependsOn && m.dependsOn.length > 0 ? (
                    <span style={{ marginLeft: "6px", padding: "1px 6px", borderRadius: "999px", background: "rgba(37,99,235,0.12)", color: "#2563eb", fontSize: "11px" }}>
                      依赖 {m.dependsOn.join(", ")}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
          {d.triggerReason === "plan_approval" ? (
            <input
              type="text"
              placeholder={
                props.verification?.configured && props.verification.command
                  ? `隐藏验收命令（当前：${props.verification.command}，留空沿用）`
                  : "⚠️ 未检测到测试命令，可在此补填（如 pnpm test / pytest -q）"
              }
              value={verifyCmdDraft}
              onChange={(e: { target: { value: string } }) => setVerifyCmdDraft(e.target.value)}
              style={inputStyle}
            />
          ) : null}
          <input
            type="text"
            placeholder="可选：补充您的修改意见或指导方向"
            value={props.guidanceByDecision[d.decisionId] ?? ""}
            onChange={(e: { target: { value: string } }) => props.onGuidanceChange(d.decisionId, e.target.value)}
            style={inputStyle}
          />
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {d.options.map((opt, idx) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  const cmd = verifyCmdDraft.trim();
                  props.onResolve(d.decisionId, opt, cmd ? { verificationCommand: cmd } : undefined);
                }}
                style={btnStyle(idx === 0 ? "primary" : "ghost", { padding: "6px 12px" })}
              >
                {formatDecisionOption(opt)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ModuleTicketCard({ modules, tickets }: { modules: ModuleView[]; tickets: TicketView[] }) {
  if (modules.length === 0 && tickets.length === 0) {
    return (
      <div style={{ fontSize: "12.5px", opacity: 0.68, padding: "18px 0", textAlign: "center" }}>
        架构师正在规划模块边界与任务拆解...
      </div>
    );
  }
  return (
    <div style={colStyle("8px")}>
      <strong style={{ fontSize: "14px" }}>模块边界与任务进度 ({modules.length} 模块 · {tickets.length} 任务)</strong>
      {modules.map((m) => (
        <div key={m.moduleId} style={{ ...boxStyle, fontSize: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <strong>{m.name}</strong> <span style={{ opacity: 0.65 }}>({m.moduleId})</span>
            {m.dependsOn && m.dependsOn.length > 0 ? (
              <span style={{ padding: "1px 6px", borderRadius: "999px", background: "rgba(37,99,235,0.12)", color: "#2563eb", fontSize: "11px" }}>
                依赖 {m.dependsOn.join(", ")}
              </span>
            ) : null}
          </div>
          <div style={{ opacity: 0.75, marginTop: "2px", wordBreak: "break-all" }}>写权限：{m.writeScope.join("、")}</div>
        </div>
      ))}
      {tickets.map((t) => (
        <div key={t.ticketId} style={{ ...boxStyle, fontSize: "12px", display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "center" }}>
          <div>
            <strong>{t.title}</strong>
            <div style={{ opacity: 0.68, marginTop: "2px" }}>负责：{formatAgentDisplay(t.assigneeAgentId)}{t.moduleId ? ` · ${t.moduleId}` : ""}</div>
          </div>
          <span style={{ fontSize: "11px", fontWeight: 600, padding: "2px 8px", borderRadius: "999px", background: "rgba(128,128,128,0.12)", flexShrink: 0 }}>
            {TICKET_STATE_LABELS[t.state] ?? t.state}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AgentSidebar(props: {
  agents: AgentView[];
  tickets: TicketView[];
  agentActivity?: SnapshotView["agentActivity"];
  agentInspect?: Record<string, AgentInspectView>;
  inventory?: HostInventoryView;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onAgentAction: (
    agentId: string,
    action: "pause" | "resume" | "interrupt" | "wake",
    label: string,
  ) => void;
  onAgentLoadoutChange: (
    agentId: string,
    loadout: { mcp_servers: string[]; skills: string[]; enabled_plugins: string[] },
  ) => void;
  onDirectMessage: (agentId: string) => void;
  liveFeed: string[];
}) {
  const { agents, tickets, agentActivity, agentInspect, inventory, selectedAgentId } = props;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const invMcps = inventory?.mcpServers ?? [];
  const invSkills = inventory?.skills ?? [];

  const copyWorktreePath = (agentId: string, wtPath: string) => {
    try {
      const nav = (globalThis as { navigator?: { clipboard?: { writeText(t: string): Promise<void> } } }).navigator;
      if (nav?.clipboard?.writeText) {
        void nav.clipboard.writeText(wtPath);
      }
      setCopiedId(agentId);
      setTimeout(() => setCopiedId((prev) => (prev === agentId ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures in restricted views.
    }
  };

  return (
    <div style={colStyle("10px")}>
      <strong style={{ fontSize: "14px" }}>团队成员 · 点击独立操控 ({agents.length})</strong>
      {agents.map((ag) => {
        const act = agentActivity?.[ag.agentId];
        const insp = agentInspect?.[ag.agentId];
        const isSel = selectedAgentId === ag.agentId;
        const agTickets = tickets.filter((t) => t.assigneeAgentId === ag.agentId);
        const toggleItem = (field: "mcp_servers" | "skills", val: string, alt?: string) => {
          const cur = {
            mcp_servers: [...(insp?.equippedMcps ?? [])],
            skills: [...(insp?.equippedSkills ?? [])],
            enabled_plugins: [...(insp?.enabledPlugins ?? [])],
          };
          const exists = cur[field].includes(val) || (alt ? cur[field].includes(alt) : false);
          cur[field] = exists ? cur[field].filter((x) => x !== val && x !== alt) : [...cur[field], val];
          props.onAgentLoadoutChange(ag.agentId, cur);
        };

        return (
          <div
            key={ag.agentId}
            onClick={() => props.onSelectAgent(ag.agentId)}
            style={{
              ...boxStyle,
              fontSize: "12px",
              cursor: "pointer",
              borderColor: isSel ? "rgba(13,148,136,0.75)" : undefined,
              background: isSel ? "rgba(13,148,136,0.06)" : undefined,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
                <span style={avatarPillStyle(ag.agentId, ag.role)}>
                  {(ROLE_LABELS[ag.role] ?? ag.role).slice(0, 1)}
                </span>
                <strong style={{ fontWeight: 600 }}>
                  {ROLE_LABELS[ag.role] ?? ag.role}
                  {ag.moduleId ? ` · ${ag.moduleId}` : ""}
                </strong>
              </div>
              <span style={{ opacity: 0.78, fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                {ag.state === "Working" ? <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#15803d", display: "inline-block" }} /> : null}
                {AGENT_STATE_LABELS[ag.state] ?? ag.state}
              </span>
            </div>
            {act?.summary ? (
              <div style={{ fontSize: "11px", color: "#0d9488", marginTop: "3px" }}>
                ● {act.summary}
              </div>
            ) : null}
            {insp?.usage && (insp.usage.totalTokens > 0 || insp.usage.costUsd > 0) ? (
              <div style={{ fontSize: "11px", opacity: 0.72, marginTop: "2px" }}>
                用量：{insp.usage.totalTokens.toLocaleString()} tok
                {insp.usage.inputTokens > 0 ? ` · 缓存 ${Math.round(insp.usage.cacheHitRate * 100)}%` : ""}
                {insp.usage.costUsd > 0 ? ` · $${insp.usage.costUsd.toFixed(3)}` : ""}
              </div>
            ) : null}
            {ag.writeScope.length > 0 ? (
              <div style={{ opacity: 0.65, marginTop: "3px", wordBreak: "break-all" }}>
                负责目录：{ag.writeScope.join("、")}
              </div>
            ) : null}

            {isSel ? (
              <div
                onClick={(e: { stopPropagation(): void }) => e.stopPropagation()}
                style={{
                  marginTop: "8px",
                  paddingTop: "8px",
                  borderTop: "1px dashed rgba(128,128,128,0.3)",
                  ...colStyle("7px"),
                }}
              >
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {ag.state === "Paused" || ag.state === "Error" || ag.state === "Blocked_Human" ? (
                    <button type="button" onClick={() => props.onAgentAction(ag.agentId, "resume", "恢复")} style={btnStyle("primary", { padding: "3px 8px", fontSize: "11px" })}>
                      恢复
                    </button>
                  ) : (
                    <button type="button" onClick={() => props.onAgentAction(ag.agentId, "pause", "暂停")} style={btnStyle("warn", { padding: "3px 8px", fontSize: "11px" })}>
                      暂停
                    </button>
                  )}
                  {ag.state === "Working" ? (
                    <button type="button" onClick={() => props.onAgentAction(ag.agentId, "interrupt", "打断本轮")} style={btnStyle("danger", { padding: "3px 8px", fontSize: "11px" })}>
                      打断本轮
                    </button>
                  ) : null}
                  {ag.state === "Idle" ? (
                    <button type="button" onClick={() => props.onAgentAction(ag.agentId, "wake", "唤醒")} style={btnStyle("ghost", { padding: "3px 8px", fontSize: "11px" })}>
                      唤醒
                    </button>
                  ) : null}
                  <button type="button" onClick={() => props.onDirectMessage(ag.agentId)} style={btnStyle("info", { padding: "3px 8px", fontSize: "11px" })}>
                    @单独发话
                  </button>
                </div>

                <div style={{ fontSize: "11px", opacity: 0.72, wordBreak: "break-all" }}>
                  模型：{insp?.slotId ?? "-"}
                  {insp?.nativeSessionId ? ` · 原生会话 ${insp.nativeSessionId.slice(0, 12)}` : ""}
                </div>

                {insp?.worktreePath ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
                    <span
                      style={{ opacity: 0.72, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, fontFamily: "ui-monospace, Consolas, monospace" }}
                      title={insp.worktreePath}
                    >
                      {insp.branchName ? `${insp.branchName} · ` : ""}{insp.worktreePath}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyWorktreePath(ag.agentId, insp.worktreePath!)}
                      style={btnStyle("ghost", { padding: "2px 7px", fontSize: "10.5px", flexShrink: 0 })}
                    >
                      {copiedId === ag.agentId ? "已复制" : "复制路径"}
                    </button>
                  </div>
                ) : null}

                {agTickets.length > 0 ? (
                  <div style={{ fontSize: "11px" }}>
                    <div style={{ fontWeight: 600, opacity: 0.75 }}>当前工单</div>
                    {agTickets.map((t) => (
                      <div key={t.ticketId} style={{ opacity: 0.85 }}>
                        • {t.title}（{TICKET_STATE_LABELS[t.state] ?? t.state}）
                      </div>
                    ))}
                  </div>
                ) : null}

                {invMcps.length > 0 || invSkills.length > 0 ? (
                  <div style={colStyle("4px")}>
                    <div style={{ fontSize: "11px", fontWeight: 600, opacity: 0.75 }}>独立装备（点击即时生效）</div>
                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {invMcps.map((m) => {
                        const on = (insp?.equippedMcps ?? []).includes(m.serverId);
                        return (
                          <button
                            key={m.serverId}
                            type="button"
                            onClick={() => toggleItem("mcp_servers", m.serverId)}
                            style={btnStyle(on ? "info" : "ghost", { padding: "2px 7px", fontSize: "11px", borderRadius: "999px" })}
                          >
                            {on ? "✓ " : ""}MCP:{m.serverId}
                          </button>
                        );
                      })}
                      {invSkills.map((s) => {
                        const on = (insp?.equippedSkills ?? []).includes(s.path) || (insp?.equippedSkills ?? []).includes(s.name);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleItem("skills", s.path, s.name)}
                            style={btnStyle(on ? "info" : "ghost", { padding: "2px 7px", fontSize: "11px", borderRadius: "999px" })}
                          >
                            {on ? "✓ " : ""}{s.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {(insp?.recentActions?.length ?? 0) > 0 ? (
                  <div style={{ fontSize: "11px", maxHeight: "120px", overflowY: "auto" }}>
                    <div style={{ fontWeight: 600, opacity: 0.75, marginBottom: "2px" }}>近期轨迹</div>
                    {insp!.recentActions.map((a, i) => (
                      <div key={i} style={{ opacity: 0.78, marginBottom: "2px" }}>• {a.summary}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
      {props.liveFeed.length > 0 ? (
        <div style={{ ...boxStyle, fontSize: "11px", maxHeight: "150px", overflowY: "auto" }}>
          {props.liveFeed.map((line, i) => (
            <div key={i} style={{ marginBottom: "3px" }}>{line}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function renderColoredDiffLines(diffText: string) {
  return diffText.split(/\r?\n/).map((line, i) => {
    let background: string | undefined;
    let color: string | undefined;
    let fontWeight: number | undefined;
    if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("diff --git") || line.startsWith("index ")) {
      color = "#64748b";
      fontWeight = 600;
    } else if (line.startsWith("@@")) {
      background = "rgba(37,99,235,0.10)";
      color = "#2563eb";
      fontWeight = 600;
    } else if (line.startsWith("+")) {
      background = "rgba(22,163,74,0.12)";
      color = "#15803d";
    } else if (line.startsWith("-")) {
      background = "rgba(220,38,38,0.11)";
      color = "#dc2626";
    }
    return (
      <div key={i} style={{ padding: "0 8px", whiteSpace: "pre", background, color, fontWeight }}>
        {line || " "}
      </div>
    );
  });
}

function splitDiffByFile(diffText: string): { file: string; adds: number; dels: number; body: string }[] {
  const chunks = String(diffText || "").split(/(?=^diff --git )/m).filter((s) => s.trim().length > 0);
  if (chunks.length === 0) return [];
  return chunks.map((chunk) => {
    const lines = chunk.split(/\r?\n/);
    const m = (lines[0] || "").match(/^diff --git a\/(.+?) b\/(.+)$/);
    const file = m ? m[2]! : "patch";
    let adds = 0;
    let dels = 0;
    for (const ln of lines) {
      if (ln.startsWith("+") && !ln.startsWith("+++")) adds += 1;
      else if (ln.startsWith("-") && !ln.startsWith("---")) dels += 1;
    }
    return { file, adds, dels, body: chunk };
  });
}

export function RevisionDiffList(props: {
  run: SnapshotView["run"];
  modules: ModuleView[];
  revisions: RevisionView[];
  expandedDiffRev: number | null;
  diffByRev: Record<number, string>;
  summaryDiff: DeliverySummaryView | null;
  canRework?: boolean;
  onToggleDiff: (revId: number) => void;
  onToggleSummaryDiff: () => void;
  onRequestRework?: (feedback: string, moduleId?: string) => void;
}) {
  const [reworkDraft, setReworkDraft] = useState<string>("");
  const [reworkTarget, setReworkTarget] = useState<string>("");
  const verified = props.revisions.filter((r) => !isBaselineRevision(r));
  if (verified.length === 0) {
    return (
      <div style={{ fontSize: "12.5px", opacity: 0.68, padding: "18px 0", textAlign: "center" }}>
        尚无已验收合入的版本；开发者通过隐藏验证与审查后，将在此提供按文件折叠 PR Diff 与打回返工能力。
      </div>
    );
  }
  const sd = props.summaryDiff;
  const fileBlocks = sd ? splitDiffByFile(sd.diff || "") : [];

  const submitRework = () => {
    const fb = reworkDraft.trim();
    if (!fb || !props.onRequestRework) return;
    props.onRequestRework(fb, reworkTarget || undefined);
    setReworkDraft("");
  };

  return (
    <div style={colStyle("8px")}>
      <div style={{ ...boxStyle, borderColor: "rgba(22,163,74,0.42)", background: "rgba(22,163,74,0.05)", ...colStyle("8px") }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "12px" }}>
          <strong>
            PR 交付总览（{props.run.sourceBranch ?? "main"} → {props.run.integrationBranch ?? "team/integration"}）
          </strong>
          <button
            type="button"
            onClick={props.onToggleSummaryDiff}
            style={btnStyle(props.run.status === "awaiting_delivery" ? "success" : "ghost", { padding: "4px 10px", fontSize: "11px" })}
          >
            {sd ? "收起总 Diff" : "按文件审阅全部净改动"}
          </button>
        </div>
        {sd ? (
          <>
            <div style={{ fontSize: "11.5px", opacity: 0.85 }}>
              改动 {sd.filesChanged.length} 个文件 · <span style={{ color: "#15803d" }}>+{sd.insertions}</span> / <span style={{ color: "#dc2626" }}>-{sd.deletions}</span>
            </div>
            {fileBlocks.length > 0 ? (
              <div style={colStyle("6px")}>
                {fileBlocks.map((fb, idx) => {
                  const slash = fb.file.lastIndexOf("/");
                  const dirPart = slash >= 0 ? fb.file.slice(0, slash + 1) : "";
                  const namePart = slash >= 0 ? fb.file.slice(slash + 1) : fb.file;
                  const tot = fb.adds + fb.dels;
                  let addSq = tot > 0 && fb.adds > 0 ? Math.max(1, Math.round((fb.adds / tot) * 5)) : 0;
                  let delSq = tot > 0 && fb.dels > 0 ? Math.max(1, Math.round((fb.dels / tot) * 5)) : 0;
                  while (addSq + delSq > 5) {
                    if (addSq >= delSq && addSq > 1) addSq -= 1;
                    else if (delSq > 1) delSq -= 1;
                    else break;
                  }
                  const neuSq = Math.max(0, 5 - addSq - delSq);
                  return (
                    <details
                      key={fb.file}
                      open={idx < 6}
                      style={{ border: "1px solid rgba(128,128,128,0.20)", borderRadius: "9px", overflow: "hidden" }}
                    >
                      <summary style={{ cursor: "pointer", padding: "6px 10px", fontSize: "11.5px", background: "rgba(128,128,128,0.07)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontFamily: "ui-monospace, Consolas, monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {dirPart ? <span style={{ opacity: 0.6 }}>{dirPart}</span> : null}
                          <strong>{namePart}</strong>
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                          <span style={{ color: "#15803d" }}>+{fb.adds}</span>
                          <span style={{ color: "#dc2626" }}>-{fb.dels}</span>
                          {tot > 0 ? (
                            <span style={{ display: "inline-flex", gap: "2px" }}>
                              {Array.from({ length: addSq }).map((_, j) => <span key={`a${j}`} style={{ width: "6px", height: "6px", borderRadius: "2px", background: "#15803d" }} />)}
                              {Array.from({ length: delSq }).map((_, j) => <span key={`d${j}`} style={{ width: "6px", height: "6px", borderRadius: "2px", background: "#dc2626" }} />)}
                              {Array.from({ length: neuSq }).map((_, j) => <span key={`n${j}`} style={{ width: "6px", height: "6px", borderRadius: "2px", background: "rgba(128,128,128,0.28)" }} />)}
                            </span>
                          ) : null}
                        </span>
                      </summary>
                      <div style={{ margin: 0, padding: "6px 0", background: "rgba(0,0,0,0.035)", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "11.5px", lineHeight: 1.54, overflowX: "auto", maxHeight: "280px" }}>
                        {renderColoredDiffLines(fb.body)}
                      </div>
                    </details>
                  );
                })}
              </div>
            ) : (
              <div style={{ margin: 0, padding: "6px 0", borderRadius: "8px", background: "rgba(0,0,0,0.05)", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "11px", overflowX: "auto", maxHeight: "300px" }}>
                {renderColoredDiffLines(sd.diff || "（无代码文本差异）")}
              </div>
            )}
          </>
        ) : (
          <div style={{ fontSize: "12px", opacity: 0.72 }}>
            已完成 {verified.length} 次验收合入，可像 GitHub PR 一样按文件折叠审阅合并主分支前的全部净改动。
          </div>
        )}
        {props.canRework && props.onRequestRework ? (
          <div style={{ paddingTop: "6px", borderTop: "1px dashed rgba(128,128,128,0.28)", ...colStyle("6px") }}>
            {props.modules.length > 0 ? (
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center", fontSize: "11px" }}>
                <span style={{ opacity: 0.7 }}>打回给：</span>
                <button
                  type="button"
                  onClick={() => setReworkTarget("")}
                  style={btnStyle(!reworkTarget ? "info" : "ghost", { padding: "2px 8px", fontSize: "11px", borderRadius: "999px" })}
                >
                  自动指派
                </button>
                {props.modules.map((m) => (
                  <button
                    key={m.moduleId}
                    type="button"
                    onClick={() => setReworkTarget(m.moduleId)}
                    style={btnStyle(reworkTarget === m.moduleId ? "info" : "ghost", { padding: "2px 8px", fontSize: "11px", borderRadius: "999px" })}
                  >
                    {m.name} ({m.moduleId})
                  </button>
                ))}
              </div>
            ) : null}
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                placeholder="审阅 Diff 发现瑕疵？写下修改意见，一键打回对应开发者返工并重新验收..."
                value={reworkDraft}
                onChange={(e: { target: { value: string } }) => setReworkDraft(e.target.value)}
                onKeyDown={(e: { key: string; preventDefault(): void }) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitRework();
                  }
                }}
                style={{ ...inputStyle, flex: 1, height: "auto", padding: "6px 10px" }}
              />
              <button type="button" onClick={submitRework} style={btnStyle("warn", { padding: "6px 12px", fontSize: "12px" })}>
                打回返工修改
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <strong style={{ fontSize: "14px" }}>按版本明细 ({verified.length})</strong>
      {verified.map((rev) => (
        <div key={rev.revId} style={{ ...boxStyle, ...colStyle("6px") }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "12px" }}>
            <span>
              <strong>v{rev.revId}</strong> · {rev.summary}
              {rev.sourceAgentId ? `（${formatAgentDisplay(rev.sourceAgentId)}）` : ""}
            </span>
            <button type="button" onClick={() => props.onToggleDiff(rev.revId)} style={btnStyle("ghost", { padding: "3px 9px", fontSize: "11px", fontWeight: 400, flexShrink: 0 })}>
              {props.expandedDiffRev === rev.revId ? "收起 Diff" : "查看 Diff"}
            </button>
          </div>
          {props.expandedDiffRev === rev.revId ? (
            <div style={{ margin: 0, padding: "6px 0", borderRadius: "8px", background: "rgba(0,0,0,0.05)", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "11px", overflowX: "auto", maxHeight: "280px" }}>
              {props.diffByRev[rev.revId] !== undefined ? renderColoredDiffLines(props.diffByRev[rev.revId]!) : <div style={{ padding: "0 8px" }}>正在加载...</div>}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function DiscussionThreadList(props: {
  threads: ThreadView[];
  agents: AgentView[];
  selectedAgentId: string | null;
  chatFilter: "all" | "discuss" | "agent";
  onChatFilterChange: (f: "all" | "discuss" | "agent") => void;
  canSteer?: boolean;
  chatTarget: string;
  onChatTargetChange: (target: string) => void;
  teamSteer?: string;
  onTeamSteerChange?: (val: string) => void;
  onTeamSteerSend?: () => void;
}) {
  const streamRef = useRef<{ scrollTop: number; scrollHeight: number; clientHeight: number } | null>(null);
  const stuckToBottomRef = useRef<boolean>(true);
  const allBubbles = buildWorkGroupStream(props.threads);
  const filtered = allBubbles.filter((b) => {
    if (props.chatFilter === "discuss") {
      return (
        b.kind === "bug" ||
        b.kind === "ask" ||
        b.kind === "reply" ||
        b.kind === "contract" ||
        b.kind === "human_interject" ||
        b.stance === "disagree"
      );
    }
    if (props.chatFilter === "agent" && props.selectedAgentId) {
      return b.senderId === props.selectedAgentId || b.recipientId === props.selectedAgentId;
    }
    return true;
  });

  const lastMsgId = filtered.length > 0 ? filtered[filtered.length - 1]!.msgId : 0;
  useEffect(() => {
    const el = streamRef.current;
    if (el && stuckToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastMsgId, props.chatFilter]);

  const toneStyle = (tone: string) => {
    if (tone === "ok") return { borderLeft: "2px solid #15803d" };
    if (tone === "warn") return { borderLeft: "2px solid #d97706", background: "rgba(245,158,11,0.08)" };
    if (tone === "human") return { borderLeft: "2px solid #18181b", background: "rgba(128,128,128,0.08)" };
    if (tone === "info") return { borderLeft: "2px solid rgba(128,128,128,0.35)" };
    return {};
  };

  return (
    <div style={colStyle("10px")}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
        <span style={{ fontSize: "12px", opacity: 0.72 }}>按时间线实时呈现交接、审查与 Bug 讨论</span>
        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", padding: "2px", borderRadius: "8px", background: "rgba(128,128,128,0.09)" }}>
          <button
            type="button"
            onClick={() => props.onChatFilterChange("all")}
            style={btnStyle(props.chatFilter === "all" ? "primary" : "ghost", { border: "none", padding: "3px 9px", fontSize: "11px" })}
          >
            全部 ({allBubbles.length})
          </button>
          <button
            type="button"
            onClick={() => props.onChatFilterChange("discuss")}
            style={btnStyle(props.chatFilter === "discuss" ? "primary" : "ghost", { border: "none", padding: "3px 9px", fontSize: "11px" })}
          >
            讨论与 Bug
          </button>
          {props.selectedAgentId ? (
            <button
              type="button"
              onClick={() => props.onChatFilterChange("agent")}
              style={btnStyle(props.chatFilter === "agent" ? "primary" : "ghost", { border: "none", padding: "3px 9px", fontSize: "11px" })}
            >
              仅看 {formatAgentDisplay(props.selectedAgentId)}
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ fontSize: "12.5px", opacity: 0.68, padding: "18px 0", textAlign: "center" }}>
          暂无符合筛选的工作群消息；成员提交方案、提审、审查点评与 Bug 讨论都会按时间线实时呈现。
        </div>
      ) : (
        <div
          ref={streamRef}
          onScroll={(e: { currentTarget: { scrollTop: number; scrollHeight: number; clientHeight: number } }) => {
            const el = e.currentTarget;
            stuckToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          style={{ ...colStyle("4px"), maxHeight: "480px", overflowY: "auto", paddingRight: "4px" }}
        >
          {filtered.slice(-60).map((b) => {
            const fromLabel = formatAgentDisplay(b.senderId);
            const toLabel = b.recipientId
              ? b.recipientId === "human"
                ? "工作群"
                : formatAgentDisplay(b.recipientId)
              : "全队";
            return (
              <div
                key={b.msgId}
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  ...toneStyle(b.tone),
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "11.5px", marginBottom: "3px" }}>
                  <span style={avatarPillStyle(b.senderId)}>{fromLabel.slice(0, 1)}</span>
                  <strong>{fromLabel}</strong>
                  <span style={{ opacity: 0.65 }}>→ {toLabel}</span>
                  <span style={{ padding: "1px 6px", borderRadius: "5px", background: "rgba(128,128,128,0.13)", fontWeight: 600, fontSize: "10.5px" }}>
                    {b.actionTag}
                  </span>
                  {b.topic && b.topic !== "团队工作进度群" ? (
                    <span style={{ marginLeft: "auto", opacity: 0.6, fontSize: "11px" }}>{b.topic.slice(0, 34)}</span>
                  ) : null}
                </div>
                <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", paddingLeft: "27px" }}>{b.content}</div>
              </div>
            );
          })}
        </div>
      )}

      {props.canSteer && props.onTeamSteerChange && props.onTeamSteerSend ? (
        <div style={{ border: "1px solid rgba(128,128,128,0.24)", borderRadius: "12px", padding: "8px 10px", ...colStyle("7px") }}>
          <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center", fontSize: "11px", paddingBottom: "6px", borderBottom: "1px solid rgba(128,128,128,0.15)" }}>
            <span style={{ opacity: 0.68 }}>发给</span>
            <button
              type="button"
              onClick={() => props.onChatTargetChange("")}
              style={btnStyle(!props.chatTarget ? "primary" : "ghost", { padding: "2px 8px", fontSize: "11px", borderRadius: "999px" })}
            >
              @全队
            </button>
            {props.agents.map((ag) => (
              <button
                key={ag.agentId}
                type="button"
                onClick={() => props.onChatTargetChange(ag.agentId)}
                style={btnStyle(props.chatTarget === ag.agentId ? "primary" : "ghost", { padding: "2px 8px", fontSize: "11px", borderRadius: "999px" })}
              >
                @{formatAgentDisplay(ag.agentId)}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="text"
              placeholder={
                props.chatTarget
                  ? `单独给 @${formatAgentDisplay(props.chatTarget)} 发指令（不污染其他成员上下文，Enter 发送）...`
                  : "在工作群向全队发送要求或纠正方向（Enter 发送）..."
              }
              value={props.teamSteer ?? ""}
              onChange={(e: { target: { value: string } }) => props.onTeamSteerChange?.(e.target.value)}
              onKeyDown={(e: { key: string; preventDefault(): void }) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  props.onTeamSteerSend?.();
                }
              }}
              style={{ ...inputStyle, border: "none", padding: "4px 2px", height: "auto", flex: 1 }}
            />
            <button type="button" onClick={props.onTeamSteerSend} style={btnStyle("primary", { padding: "5px 13px" })}>
              {props.chatTarget ? `发给 @${formatAgentDisplay(props.chatTarget)}` : "发送"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
