/** Human-readable briefing narrator: highlights key technical choices, summarizes routine chatter. */

import {
  cleanDiscussionContent,
  formatAgentLabel,
  formatDecisionTitle,
  isBaselineRevision,
  isKeyDiscussionMessage,
  type LiveUpdateEvent,
  type RunSnapshot,
} from "../runtime/index.js";

export { isKeyDiscussionMessage };

const PLUMBING_TOOLS = new Set([
  "write_handoff",
  "read_inbox",
  "get_status",
  "list_tickets",
  "list_threads",
  "mark_read",
]);

const TOOL_NARRATION: Readonly<Record<string, (actor: string) => string>> = {
  propose_plan: (a) => `📐 ${a} 已提交模块拆分与接口方案`,
  run_verification: (a) => `🧪 ${a} 正在隐藏全量环境中运行验证测试`,
  submit_work: (a) => `📦 ${a} 已提交改动，进入越界检查与审查流程`,
  request_review: (a) => `🔎 ${a} 已发起代码审查请求`,
  submit_review: (a) => `📝 ${a} 已提交代码审查结论`,
  signoff_qa: (a) => `✅ ${a} 已提交 QA 验收签字`,
  report_bug: (a) => `🔍 ${a} 发现问题，已提交缺陷单待修复`,
  propose_contract_change: (a) => `📋 ${a} 提出了跨模块接口变更建议`,
  escalate_to_human: (a) => `🔔 ${a} 遇到关键分歧或阻塞，正在上报给你拍板`,
};

function cleanSnippet(raw: string, maxLen: number): string {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, "[代码片段]")
    .replace(/[#*`>_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

export class RunProgressNarrator {
  private readonly seenMsgIds = new Set<number>();
  private readonly seenRevIds = new Set<number>();
  private readonly seenDecisionIds = new Set<string>();
  private readonly lastAgentStates = new Map<string, string>();
  private step = 0;

  seed(snapshot: RunSnapshot | null): void {
    if (!snapshot) return;
    for (const th of snapshot.threads) {
      for (const m of th.messages) this.seenMsgIds.add(m.msgId);
    }
    for (const r of snapshot.revisions) this.seenRevIds.add(r.revId);
    for (const d of snapshot.openDecisions) this.seenDecisionIds.add(d.decisionId);
    for (const a of snapshot.agents) this.lastAgentStates.set(a.agentId, a.state);
  }

  /** Format high-signal, readable progress updates while filtering noisy internal plumbing logs. */
  narrate(ev: LiveUpdateEvent): { progress: number; message: string }[] {
    const out: { progress: number; message: string }[] = [];
    const push = (message: string): void => {
      const clean = message.replace(/\s+/g, " ").trim();
      if (!clean) return;
      this.step += 1;
      out.push({ progress: this.step, message: clean.slice(0, 180) });
    };

    if (ev.type === "agent_event" && ev.event) {
      const summary = ev.event.summary.replace(/\s+/g, " ").trim();
      if (!summary) return out;
      const actor = ev.agentId ? formatAgentLabel(ev.agentId) : "成员";
      if (summary.includes("GUARD DECLINED")) {
        push(`🛡️ 护栏已拦截越界操作（${actor}）：${cleanSnippet(summary.replace(/\[.*?\]\s*/, ""), 100)}`);
      } else if (ev.event.kind === "error") {
        push(`⚠️ ${actor} 遇到异常：${cleanSnippet(summary, 110)}`);
      } else if (ev.event.kind === "tool_call") {
        const tool = String(ev.event.data.tool ?? "");
        const shortTool = tool.replace(/^mcp__.+?__/, "");
        if (!shortTool || PLUMBING_TOOLS.has(shortTool)) return out;
        const formatter = TOOL_NARRATION[shortTool];
        if (formatter) push(formatter(actor));
      }
      return out;
    }

    if (ev.type === "snapshot" && ev.snapshot) {
      const snap = ev.snapshot;

      // 1. Discussions: preserve key technical choices & trade-offs; summarize routine chatter
      let routineCount = 0;
      let lastRoutineActor = "";
      for (const th of snap.threads) {
        for (const m of th.messages) {
          if (this.seenMsgIds.has(m.msgId)) continue;
          this.seenMsgIds.add(m.msgId);
          const from = formatAgentLabel(m.senderId);
          const to = m.recipientId ? ` → ${formatAgentLabel(m.recipientId)}` : "";
          const cleaned = cleanDiscussionContent(m.content);
          if (isKeyDiscussionMessage(m)) {
            push(`💡 关键讨论（${from}${to}）：${cleanSnippet(cleaned, 125)}`);
          } else {
            routineCount += 1;
            lastRoutineActor = `${from}${to}`;
          }
        }
      }
      if (routineCount > 0) {
        push(
          routineCount === 1
            ? `💬 ${lastRoutineActor} 同步了一项常规进展`
            : `💬 团队成员间完成了 ${routineCount} 条常规细节同步`,
        );
      }

      // 2. Newly verified & merged revisions on team/integration (skip initial baseline v1)
      for (const rev of snap.revisions) {
        if (this.seenRevIds.has(rev.revId)) continue;
        this.seenRevIds.add(rev.revId);
        if (isBaselineRevision(rev)) continue;
        const mod = rev.moduleId ? `${rev.moduleId} 模块` : formatAgentLabel(rev.sourceAgentId ?? "开发");
        const count = rev.filesChanged.length;
        const note = rev.summary ? `：${cleanSnippet(rev.summary, 70)}` : "";
        push(`✅ ${mod} 通过隐藏验收，已合入集成版本 v${rev.revId}${count > 0 ? `（改动 ${count} 个文件）` : ""}${note}`);
      }

      // 3. New human decision cards requiring attention
      for (const d of snap.openDecisions) {
        if (this.seenDecisionIds.has(d.decisionId)) continue;
        this.seenDecisionIds.add(d.decisionId);
        push(`🔔 需要你拍板：${cleanSnippet(formatDecisionTitle(d.title), 90)}`);
      }

      // 4. Meaningful agent lifecycle transitions (skip noisy Working -> Idle churn)
      for (const a of snap.agents) {
        const prev = this.lastAgentStates.get(a.agentId);
        if (prev === a.state) continue;
        this.lastAgentStates.set(a.agentId, a.state);
        const actor = formatAgentLabel(a.agentId, a.role, a.moduleId);
        if (a.state === "Working" && !prev) {
          push(`🚀 ${actor} 已开始工作`);
        } else if (a.state === "Blocked_Human") {
          push(`⏸️ ${actor} 已暂停，等待你的决断`);
        } else if (a.state === "Error") {
          push(`⚠️ ${actor} 执行受阻，正在处理`);
        }
      }
    }

    return out;
  }
}
