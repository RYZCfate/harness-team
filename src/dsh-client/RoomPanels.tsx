/** Presentational panels for `LiveCollabRoom` (empty onboarding, decisions, agents, diffs, threads). */

import React from "react";

import { AGENT_STATE_LABELS, ROLE_LABELS, RUN_STATUS_LABELS } from "../runtime/presentation.js";
import { boxStyle, btnStyle, cardStyle, colStyle, inputStyle, textareaStyle } from "./styles.js";
import {
  formatAgentDisplay,
  type AgentView,
  type DecisionView,
  type RevisionView,
  type SnapshotView,
  type ThreadView,
} from "./useLiveRoom.js";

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

function cleanUserMessage(raw: string): string {
  return raw
    .replace(/\n?When done, call submit_review\([^)]*\)\.?/g, "")
    .replace(/^Review request for review_id=[^\s]+ \((commit [a-f0-9]+)\):\s*/i, "提交审核（$1）：")
    .replace(/^\[QA-[a-f0-9]+\]\s*/i, "")
    .trim();
}

export function RoomEmptyState(props: {
  quickRepo: string;
  quickGoal: string;
  starting: boolean;
  statusMsg: string;
  onRepoChange: (v: string) => void;
  onGoalChange: (v: string) => void;
  onStart: () => void;
}) {
  return (
    <div style={{ maxWidth: "760px", margin: "0 auto", padding: "32px 24px", ...colStyle("20px") }}>
      <div>
        <h2 style={{ margin: "0 0 6px 0", fontSize: "20px" }}>AI 团队协作室</h2>
        <p style={{ margin: 0, fontSize: "13px", opacity: 0.72, lineHeight: 1.6 }}>
          你可以在任意会话中直接用自然语言让 AI 团队接管开发，也可以在这里发起或恢复协作任务；启动后将实时展示分工进度、讨论记录、代码变动与验收结果。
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
        <div style={{ fontSize: "14px", fontWeight: 600 }}>快速发起团队协作</div>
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
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            disabled={props.starting}
            onClick={props.onStart}
            style={btnStyle("primary", { padding: "7px 16px", fontSize: "13px", cursor: props.starting ? "wait" : "pointer" })}
          >
            {props.starting ? "正在启动..." : "启动 AI 团队"}
          </button>
          {props.statusMsg ? <span style={{ fontSize: "12px", opacity: 0.78 }}>{props.statusMsg}</span> : null}
        </div>
      </div>
    </div>
  );
}

export function RunHeaderBar(props: {
  run: SnapshotView["run"];
  onControl: (action: "pause" | "resume" | "stop", label: string) => void;
  onDeliver: () => void;
  onReset: () => void;
}) {
  const { run } = props;
  const isTerminal = run.status === "delivered" || run.status === "stopped" || run.status === "failed";
  return (
    <div style={{ ...boxStyle, borderRadius: "12px", padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
      <div style={{ flex: "1 1 360px", minWidth: 0 }}>
        <strong style={{ fontSize: "15px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }} title={run.goal}>
          {run.goal}
        </strong>
        <div style={{ fontSize: "12px", opacity: 0.72, marginTop: "4px" }}>
          {RUN_STATUS_LABELS[run.status] ?? run.status} · 已消耗 {run.totalTokens.toLocaleString()} tokens
          {run.totalCostUsd > 0 ? ` ($${run.totalCostUsd.toFixed(3)})` : ""}
        </div>
      </div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {run.status === "running" ? <button type="button" onClick={() => props.onControl("pause", "暂停")} style={btnStyle("warn")}>暂停</button> : null}
        {run.status === "paused" ? <button type="button" onClick={() => props.onControl("resume", "继续")} style={btnStyle("info")}>继续</button> : null}
        {!isTerminal ? <button type="button" onClick={() => props.onControl("stop", "停止")} style={btnStyle("danger")}>停止任务</button> : null}
        {run.status === "awaiting_delivery" ? <button type="button" onClick={props.onDeliver} style={btnStyle("success", { padding: "7px 16px" })}>确认交付至主分支</button> : null}
        {isTerminal ? <button type="button" onClick={props.onReset} style={btnStyle("ghost", { padding: "7px 14px" })}>新建任务</button> : null}
      </div>
    </div>
  );
}

export function DecisionCardList(props: {
  decisions: DecisionView[];
  guidanceByDecision: Record<string, string>;
  onGuidanceChange: (id: string, val: string) => void;
  onResolve: (id: string, opt: string) => void;
}) {
  if (props.decisions.length === 0) return null;
  return (
    <div style={colStyle("10px")}>
      <strong style={{ fontSize: "14px" }}>待您确认 ({props.decisions.length})</strong>
      {props.decisions.map((d) => (
        <div key={d.decisionId} style={{ padding: "14px", borderRadius: "10px", border: "1px solid rgba(234,88,12,0.45)", background: "rgba(234,88,12,0.06)", ...colStyle("8px") }}>
          <strong>{d.title === "Approve Architecture & Dynamic Module Plan" ? "请确认模块拆分方案" : d.title}</strong>
          <div style={{ fontSize: "13px", opacity: 0.85 }}>{d.summary}</div>
          <input
            type="text"
            placeholder="可选：补充您的修改意见或指导方向"
            value={props.guidanceByDecision[d.decisionId] ?? ""}
            onChange={(e: { target: { value: string } }) => props.onGuidanceChange(d.decisionId, e.target.value)}
            style={inputStyle}
          />
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {d.options.map((opt) => (
              <button key={opt} type="button" onClick={() => props.onResolve(d.decisionId, opt)} style={btnStyle("info", { padding: "6px 12px" })}>
                {OPTION_LABEL[opt] ?? opt}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function AgentSidebar({ agents, liveFeed }: { agents: AgentView[]; liveFeed: string[] }) {
  return (
    <div style={colStyle("10px")}>
      <strong style={{ fontSize: "14px" }}>团队成员</strong>
      {agents.map((ag) => (
        <div key={ag.agentId} style={{ ...boxStyle, fontSize: "12px" }}>
          <div style={{ fontWeight: 600 }}>
            {ROLE_LABELS[ag.role] ?? ag.role}
            {ag.moduleId ? ` · ${ag.moduleId}` : ""}{" "}
            <span style={{ opacity: 0.65, fontWeight: 400 }}>
              ({AGENT_STATE_LABELS[ag.state] ?? ag.state})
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
        <div style={{ ...boxStyle, fontSize: "11px", maxHeight: "180px", overflowY: "auto" }}>
          {liveFeed.map((line, i) => (
            <div key={i} style={{ marginBottom: "3px" }}>{line}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function RevisionDiffList(props: {
  revisions: RevisionView[];
  expandedDiffRev: number | null;
  diffByRev: Record<number, string>;
  onToggleDiff: (revId: number) => void;
}) {
  if (props.revisions.length === 0) return null;
  return (
    <div style={colStyle("8px")}>
      <strong style={{ fontSize: "14px" }}>已完成变更 ({props.revisions.length})</strong>
      {props.revisions.map((rev) => (
        <div key={rev.revId} style={{ ...boxStyle, ...colStyle("6px") }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "12px" }}>
            <span>
              <strong>版本 {rev.revId}</strong> · {rev.summary === "Initial integration baseline" ? "初始基线版本" : rev.summary}
            </span>
            <button type="button" onClick={() => props.onToggleDiff(rev.revId)} style={btnStyle("ghost", { padding: "3px 9px", fontSize: "11px", fontWeight: 400, flexShrink: 0 })}>
              {props.expandedDiffRev === rev.revId ? "收起改动" : "查看改动"}
            </button>
          </div>
          {props.expandedDiffRev === rev.revId ? (
            <pre style={{ margin: 0, padding: "8px 10px", borderRadius: "8px", background: "rgba(0,0,0,0.06)", fontSize: "11px", overflowX: "auto", maxHeight: "260px", whiteSpace: "pre-wrap" }}>
              {props.diffByRev[rev.revId] ?? "正在加载..."}
            </pre>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function DiscussionThreadList(props: {
  threads: ThreadView[];
  interjectByThread: Record<string, string>;
  onInterjectChange: (threadId: string, val: string) => void;
  onInterjectSend: (threadId: string) => void;
}) {
  return (
    <>
      <strong style={{ fontSize: "14px" }}>团队讨论记录 ({props.threads.length})</strong>
      {props.threads.length === 0 ? <div style={{ fontSize: "13px", opacity: 0.7 }}>成员尚未发起讨论…</div> : null}
      {props.threads.map((th) => (
        <div key={th.threadId} style={{ ...boxStyle, padding: "12px 14px", ...colStyle("8px") }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <strong>{th.topic}</strong>
            {th.debateRound > 0 ? <span style={{ opacity: 0.65 }}>第 {th.debateRound}/{th.maxRounds} 轮</span> : null}
          </div>
          <div style={colStyle("6px")}>
            {th.messages.map((m) => (
              <div key={m.msgId} style={{ padding: "8px 10px", borderRadius: "8px", background: m.senderId === "human" ? "rgba(37,99,235,0.10)" : "rgba(128,128,128,0.06)", fontSize: "13px" }}>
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
              value={props.interjectByThread[th.threadId] ?? ""}
              onChange={(e: { target: { value: string } }) => props.onInterjectChange(th.threadId, e.target.value)}
              style={{ ...inputStyle, flex: 1, height: "auto", padding: "6px 10px" }}
            />
            <button type="button" onClick={() => props.onInterjectSend(th.threadId)} style={btnStyle("primary", { padding: "6px 14px", fontWeight: 400 })}>
              发送
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
