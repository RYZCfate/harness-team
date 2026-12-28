/** Presentational panels for `LiveCollabRoom` (stage bar, onboarding, decisions, modules, diffs, threads). */

import React, { useState } from "react";

import {
  AGENT_STATE_LABELS,
  ROLE_LABELS,
  RUN_STATUS_LABELS,
  TICKET_STATE_LABELS,
  cleanDiscussionContent,
  computeStageIndex,
  countVerifiedRevisions,
  formatDecisionOption,
  formatDecisionTitle,
  isBaselineRevision,
  isKeyDiscussionMessage,
} from "../runtime/presentation.js";
import { boxStyle, btnStyle, cardStyle, colStyle, inputStyle, textareaStyle } from "./styles.js";
import {
  formatAgentDisplay,
  type AgentView,
  type DecisionView,
  type DeliverySummaryView,
  type ModuleView,
  type RevisionView,
  type SnapshotView,
  type ThreadView,
  type TicketView,
} from "./useLiveRoom.js";

const STANCE_LABEL: Record<string, string> = {
  proposal: "提议",
  agree: "赞成",
  disagree: "异议",
  neutral: "说明",
};

const STAGE_NAMES = ["1. 方案设计", "2. 并行开发", "3. 隐藏验收与 QA", "4. 审查与交付"];

export function StageProgressBar({ snapshot }: { snapshot: SnapshotView }) {
  const stageIdx = computeStageIndex(snapshot);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "8px" }}>
      {STAGE_NAMES.map((name, i) => {
        const done = i < stageIdx;
        const active = i === stageIdx;
        return (
          <div
            key={name}
            style={{
              padding: "8px 10px",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 600,
              border: active
                ? "1px solid rgba(13,148,136,0.65)"
                : done
                  ? "1px solid rgba(22,163,74,0.38)"
                  : "1px solid rgba(128,128,128,0.22)",
              background: active
                ? "rgba(13,148,136,0.12)"
                : done
                  ? "rgba(22,163,74,0.10)"
                  : "transparent",
              color: active ? "#0d9488" : done ? "#16a34a" : "inherit",
              opacity: !done && !active ? 0.65 : 1,
            }}
          >
            {done ? "✓ " : active ? "● " : ""}
            {name}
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
  onControl: (action: "pause" | "resume" | "stop", label: string) => void;
  onDeliver: () => void;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState<"stop" | "deliver" | null>(null);
  const { run, revisions, verification } = props;
  const isTerminal = run.status === "delivered" || run.status === "stopped" || run.status === "failed";
  const verifiedCount = countVerifiedRevisions(revisions);
  return (
    <div style={{ ...boxStyle, borderRadius: "12px", padding: "14px 16px", ...colStyle("10px") }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ flex: "1 1 360px", minWidth: 0 }}>
          <strong style={{ fontSize: "15px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }} title={run.goal}>
            {run.goal}
          </strong>
          <div style={{ fontSize: "12px", opacity: 0.78, marginTop: "4px" }}>
            {RUN_STATUS_LABELS[run.status] ?? run.status} · 已验收合入 {verifiedCount} 版 · 已消耗 {run.totalTokens.toLocaleString()} tokens
            {run.totalCostUsd > 0 ? ` ($${run.totalCostUsd.toFixed(3)})` : ""}
          </div>
          {verification ? (
            <div style={{ fontSize: "11.5px", marginTop: "4px", color: verification.configured ? "#15803d" : "#b45309" }}>
              {verification.configured && verification.command
                ? `✓ 隐藏验收命令：${verification.command}`
                : "⚠️ 未检测到项目测试命令（当前仅做代码审查，不代表自动单测通过）"}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {run.status === "running" ? <button type="button" onClick={() => { setConfirming(null); props.onControl("pause", "暂停"); }} style={btnStyle("warn")}>暂停</button> : null}
          {run.status === "paused" ? <button type="button" onClick={() => { setConfirming(null); props.onControl("resume", "继续"); }} style={btnStyle("info")}>继续</button> : null}
          {!isTerminal ? <button type="button" onClick={() => setConfirming("stop")} style={btnStyle("danger")}>停止任务</button> : null}
          {run.status === "awaiting_delivery" ? <button type="button" onClick={() => setConfirming("deliver")} style={btnStyle("success", { padding: "7px 16px" })}>确认交付至主分支</button> : null}
          {isTerminal ? <button type="button" onClick={props.onReset} style={btnStyle("ghost", { padding: "7px 14px" })}>新建任务</button> : null}
        </div>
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
  if (modules.length === 0 && tickets.length === 0) return null;
  return (
    <div style={colStyle("8px")}>
      <strong style={{ fontSize: "14px" }}>模块边界与任务进度 ({modules.length} 模块 · {tickets.length} 任务)</strong>
      {modules.map((m) => (
        <div key={m.moduleId} style={{ ...boxStyle, fontSize: "12px" }}>
          <strong>{m.name}</strong> <span style={{ opacity: 0.65 }}>({m.moduleId})</span>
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

export function AgentSidebar({
  agents,
  agentActivity,
  liveFeed,
}: {
  agents: AgentView[];
  agentActivity?: SnapshotView["agentActivity"];
  liveFeed: string[];
}) {
  return (
    <div style={colStyle("10px")}>
      <strong style={{ fontSize: "14px" }}>团队成员与实时动态</strong>
      {agents.map((ag) => {
        const act = agentActivity?.[ag.agentId];
        return (
          <div key={ag.agentId} style={{ ...boxStyle, fontSize: "12px" }}>
            <div style={{ fontWeight: 600 }}>
              {ROLE_LABELS[ag.role] ?? ag.role}
              {ag.moduleId ? ` · ${ag.moduleId}` : ""}{" "}
              <span style={{ opacity: 0.65, fontWeight: 400 }}>
                ({AGENT_STATE_LABELS[ag.state] ?? ag.state})
              </span>
            </div>
            {act?.summary ? (
              <div style={{ fontSize: "11px", color: "#0d9488", marginTop: "3px" }}>
                ● {act.summary}
              </div>
            ) : null}
            {ag.writeScope.length > 0 ? (
              <div style={{ opacity: 0.65, marginTop: "3px", wordBreak: "break-all" }}>
                负责目录：{ag.writeScope.join("、")}
              </div>
            ) : null}
          </div>
        );
      })}
      {liveFeed.length > 0 ? (
        <div style={{ ...boxStyle, fontSize: "11px", maxHeight: "180px", overflowY: "auto" }}>
          {liveFeed.map((line, i) => (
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

export function RevisionDiffList(props: {
  run: SnapshotView["run"];
  revisions: RevisionView[];
  expandedDiffRev: number | null;
  diffByRev: Record<number, string>;
  summaryDiff: DeliverySummaryView | null;
  onToggleDiff: (revId: number) => void;
  onToggleSummaryDiff: () => void;
}) {
  const verified = props.revisions.filter((r) => !isBaselineRevision(r));
  if (verified.length === 0) return null;
  const sd = props.summaryDiff;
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
            {sd ? "收起总 Diff" : "查看全部净改动"}
          </button>
        </div>
        {sd ? (
          <>
            <div style={{ fontSize: "11.5px", opacity: 0.85 }}>
              改动 {sd.filesChanged.length} 个文件 · <span style={{ color: "#15803d" }}>+{sd.insertions}</span> / <span style={{ color: "#dc2626" }}>-{sd.deletions}</span>
              {sd.filesChanged.length > 0 ? `（${sd.filesChanged.join("、")}）` : ""}
            </div>
            <div style={{ margin: 0, padding: "6px 0", borderRadius: "8px", background: "rgba(0,0,0,0.05)", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "11px", overflowX: "auto", maxHeight: "300px" }}>
              {renderColoredDiffLines(sd.diff || "（无代码文本差异）")}
            </div>
          </>
        ) : (
          <div style={{ fontSize: "12px", opacity: 0.72 }}>
            已完成 {verified.length} 次验收合入，可一键审阅合并主分支前的全部净改动。
          </div>
        )}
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
  canSteer?: boolean;
  teamSteer?: string;
  onTeamSteerChange?: (val: string) => void;
  onTeamSteerSend?: () => void;
  interjectByThread: Record<string, string>;
  onInterjectChange: (threadId: string, val: string) => void;
  onInterjectSend: (threadId: string) => void;
}) {
  return (
    <>
      <strong style={{ fontSize: "14px" }}>团队讨论与实时插话 ({props.threads.length})</strong>
      {props.canSteer && props.onTeamSteerChange && props.onTeamSteerSend ? (
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            type="text"
            placeholder="向正在工作的团队随时发送临时要求或纠正方向（按 Enter 发送）..."
            value={props.teamSteer ?? ""}
            onChange={(e: { target: { value: string } }) => props.onTeamSteerChange?.(e.target.value)}
            onKeyDown={(e: { key: string; preventDefault(): void }) => {
              if (e.key === "Enter") {
                e.preventDefault();
                props.onTeamSteerSend?.();
              }
            }}
            style={{ ...inputStyle, flex: 1, height: "auto", padding: "6px 10px" }}
          />
          <button type="button" onClick={props.onTeamSteerSend} style={btnStyle("primary", { padding: "6px 14px", fontWeight: 500 })}>
            发送给全队
          </button>
        </div>
      ) : null}
      {props.threads.length === 0 ? <div style={{ fontSize: "13px", opacity: 0.7 }}>成员正在独立推进中，暂无内部讨论；你可以在上方随时向全队发话。</div> : null}
      {props.threads.map((th) => {
        const keyMsgs = th.messages.filter((m) => isKeyDiscussionMessage(m));
        const routineMsgs = th.messages.filter((m) => !isKeyDiscussionMessage(m));
        return (
          <div key={th.threadId} style={{ ...boxStyle, padding: "12px 14px", ...colStyle("8px") }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
              <strong>{th.topic}</strong>
              {th.debateRound > 0 ? <span style={{ opacity: 0.65 }}>第 {th.debateRound}/{th.maxRounds} 轮</span> : null}
            </div>
            <div style={colStyle("6px")}>
              {keyMsgs.map((m) => {
                const isWarn = m.stance === "disagree" || m.kind === "bug";
                return (
                  <div
                    key={m.msgId}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      borderLeft: m.senderId === "human" ? "3px solid #2563eb" : isWarn ? "3px solid #d97706" : "3px solid #0d9488",
                      background: m.senderId === "human" ? "rgba(37,99,235,0.10)" : isWarn ? "rgba(217,119,6,0.09)" : "rgba(13,148,136,0.08)",
                      fontSize: "13px",
                    }}
                  >
                    <div style={{ fontSize: "11px", opacity: 0.75, marginBottom: "2px" }}>
                      <strong>{formatAgentDisplay(m.senderId)}</strong>
                      {m.stance && STANCE_LABEL[m.stance] ? ` · ${STANCE_LABEL[m.stance]}` : ""}
                    </div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{cleanDiscussionContent(m.content)}</div>
                  </div>
                );
              })}
              {keyMsgs.length === 0 && routineMsgs.length > 0 ? (
                <div style={{ fontSize: "12px", opacity: 0.75 }}>
                  最近同步（{formatAgentDisplay(routineMsgs[routineMsgs.length - 1]!.senderId)}）：
                  {cleanDiscussionContent(routineMsgs[routineMsgs.length - 1]!.content).slice(0, 120)}
                </div>
              ) : null}
              {routineMsgs.length > 0 ? (
                <details style={{ fontSize: "12px" }}>
                  <summary style={{ cursor: "pointer", opacity: 0.7 }}>展开其余 {routineMsgs.length} 条常规同步记录</summary>
                  <div style={{ ...colStyle("4px"), marginTop: "6px" }}>
                    {routineMsgs.map((m) => (
                      <div key={m.msgId} style={{ padding: "5px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.06)" }}>
                        <strong>{formatAgentDisplay(m.senderId)}</strong>：{cleanDiscussionContent(m.content)}
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                placeholder="直接插话指导（按 Enter 发送）..."
                value={props.interjectByThread[th.threadId] ?? ""}
                onChange={(e: { target: { value: string } }) => props.onInterjectChange(th.threadId, e.target.value)}
                onKeyDown={(e: { key: string; preventDefault(): void }) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    props.onInterjectSend(th.threadId);
                  }
                }}
                style={{ ...inputStyle, flex: 1, height: "auto", padding: "6px 10px" }}
              />
              <button type="button" onClick={() => props.onInterjectSend(th.threadId)} style={btnStyle("primary", { padding: "6px 14px", fontWeight: 400 })}>
                发送
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
