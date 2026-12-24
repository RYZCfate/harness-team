/** Human-readable briefing narrator: highlights key technical choices, summarizes routine chatter. */

import type { MessageRecord } from "../domain/index.js";
import type { LiveUpdateEvent, RunSnapshot } from "../runtime/index.js";

const ROLE_LABELS: Record<string, string> = {
  architect: "架构师",
  developer: "开发",
  dev: "开发",
  qa: "测试 QA",
  reviewer: "审查",
};

const PLUMBING_TOOLS = new Set([
  "write_handoff",
  "read_inbox",
  "get_status",
  "list_tickets",
  "list_threads",
  "mark_read",
]);

const KEY_DECISION_RE =
  /(选型|架构|接口|契约|方案|权衡|调整|重构|兼容|风险|性能|安全|拆分|放弃|改用|采用|反对|分歧|trade-?off|schema|contract|breaking|refactor|migrate|architecture|decision|proposal|reject)/i;

export function isKeyDiscussionMessage(msg: Pick<MessageRecord, "content" | "stance" | "kind">): boolean {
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
      if (summary.includes("GUARD DECLINED")) {
        push(`🛡️ 护栏已拦截越界操作（${ev.agentId ?? "成员"}）：${cleanSnippet(summary.replace(/\[.*?\]\s*/, ""), 100)}`);
      } else if (ev.event.kind === "error") {
        push(`⚠️ ${ev.agentId ?? "成员"} 遇到异常：${cleanSnippet(summary, 110)}`);
      } else if (ev.event.kind === "tool_call") {
        const tool = String(ev.event.data.tool ?? "");
        const shortTool = tool.replace(/^mcp__[^_]+__/, "");
        if (!shortTool || PLUMBING_TOOLS.has(shortTool)) return out;
        if (shortTool === "propose_plan") push(`📐 ${ev.agentId ?? "架构师"} 已提交模块拆分与接口方案`);
        else if (shortTool === "submit_for_verification") push(`🧪 ${ev.agentId ?? "开发"} 已提交改动，进入隐藏全量测试`);
        else if (shortTool === "report_bug") push(`🔍 ${ev.agentId ?? "QA"} 发现问题，已提交缺陷单待修复`);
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
          const to = m.recipientId ? ` → ${m.recipientId}` : "";
          if (isKeyDiscussionMessage(m)) {
            push(`💡 关键讨论（${m.senderId}${to}）：${cleanSnippet(m.content, 125)}`);
          } else {
            routineCount += 1;
            lastRoutineActor = `${m.senderId}${to}`;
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

      // 2. Newly verified & merged revisions on team/integration
      for (const rev of snap.revisions) {
        if (this.seenRevIds.has(rev.revId)) continue;
        this.seenRevIds.add(rev.revId);
        const mod = rev.moduleId ? `${rev.moduleId} 模块` : (rev.sourceAgentId ?? "开发");
        const count = rev.filesChanged.length;
        const note = rev.summary ? `：${cleanSnippet(rev.summary, 70)}` : "";
        push(`✅ ${mod} 通过隐藏验收，已合入集成版本 v${rev.revId}${count > 0 ? `（改动 ${count} 个文件）` : ""}${note}`);
      }

      // 3. New human decision cards requiring attention
      for (const d of snap.openDecisions) {
        if (this.seenDecisionIds.has(d.decisionId)) continue;
        this.seenDecisionIds.add(d.decisionId);
        push(`🔔 需要你拍板：${cleanSnippet(d.title, 90)}`);
      }

      // 4. Meaningful agent lifecycle transitions (skip noisy Working -> Idle churn)
      for (const a of snap.agents) {
        const prev = this.lastAgentStates.get(a.agentId);
        if (prev === a.state) continue;
        this.lastAgentStates.set(a.agentId, a.state);
        const roleLabel = ROLE_LABELS[a.role] ?? a.role;
        if (a.state === "Working" && !prev) {
          push(`🚀 ${roleLabel}（${a.agentId}）已开始工作`);
        } else if (a.state === "Blocked_Human") {
          push(`⏸️ ${roleLabel}（${a.agentId}）已暂停，等待你的决断`);
        } else if (a.state === "Error") {
          push(`⚠️ ${roleLabel}（${a.agentId}）执行受阻，正在处理`);
        }
      }
    }

    return out;
  }
}
