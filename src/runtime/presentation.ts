/**
 * Pure, Node-free presentation labels, key-discussion heuristics, and briefing summaries.
 * Safe to bundle directly into browser UIs (`dsh-client`) as well as Node hosts (`codex-plugin`).
 */

import type { TeamProfile } from "../domain/index.js";
import type { HostInventory } from "./host-inventory.js";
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
  Error: "需关注",
};

export const RUN_STATUS_LABELS: Readonly<Record<string, string>> = {
  bootstrapping: "初始化中",
  awaiting_plan: "等待批准方案",
  running: "协作进行中",
  paused: "已暂停",
  awaiting_delivery: "已验收 · 等待交付主分支",
  delivered: "已交付主分支",
  stopped: "已终止",
  failed: "运行异常",
};

export const TICKET_STATE_LABELS: Readonly<Record<string, string>> = {
  Backlog: "待开始",
  In_Progress: "开发中",
  In_Review: "审查中",
  Rework: "返工修复",
  Blocked_Human: "等待拍板",
  Queued_Merge: "排队合入",
  Merged: "已验收合入",
  Verified: "已通过验证",
  Failed: "验证未通过",
  Auto_Closed_Stale: "已随新版关闭",
  Cancelled: "已取消",
};

export const THREAD_STATE_LABELS: Readonly<Record<string, string>> = {
  Open: "进行中",
  Resolved: "已达成一致",
  Resolved_Human: "已按拍板定案",
  Escalated: "已上报人类",
  Closed: "已归档",
};

export const DECISION_OPTION_LABELS: Readonly<Record<string, string>> = {
  approve_plan: "批准方案并开始开发",
  reject_plan: "打回并按意见重画",
  adopt_option_a: "采用方案 A",
  adopt_option_b: "采用方案 B",
  human_ruling: "按我的意见执行",
  grant_two_more_rounds: "允许继续讨论 2 轮",
  retry_with_guidance: "按意见重试",
  rollback_and_retry: "回退后重试",
  warn_and_retry: "警告越界并重试",
  cancel_ticket: "取消该任务",
  raise_budget_and_resume: "放宽预算并继续",
  stop_run: "停止当前任务",
  deliver_to_main: "立即合并交付到主分支",
  review_diff_first: "先审阅 Diff，稍后手动交付",
};

export const ISOLATION_MODE_LABELS: Readonly<Record<string, string>> = {
  write_guard: "标准隔离（全量可读，越界写入自动回滚）",
  strict_sparse: "严格目录隔离（仅挂载所属模块目录）",
};

export interface GroupChatBubble {
  readonly msgId: number;
  readonly threadId: string;
  readonly topic: string;
  readonly senderId: string;
  readonly recipientId: string | null;
  readonly kind: string;
  readonly stance: string | null;
  readonly content: string;
  readonly actionTag: string;
  readonly tone: "normal" | "ok" | "warn" | "info" | "human";
  readonly createdAt?: string;
}

export function classifyMessageBadge(msg: {
  readonly senderId: string;
  readonly kind?: string | null;
  readonly stance?: string | null;
  readonly content: string;
}): { readonly label: string; readonly tone: "normal" | "ok" | "warn" | "info" | "human" } {
  const c = msg.content || "";
  if (msg.senderId === "human" || msg.kind === "human_interject") {
    return { label: "我的指令", tone: "human" };
  }
  if (c.startsWith("[已合入")) return { label: "已验收合入", tone: "ok" };
  if (c.startsWith("[QA 验收通过")) return { label: "QA 通过", tone: "ok" };
  if (c.startsWith("[QA 验收未通过")) return { label: "QA 发现问题", tone: "warn" };
  if (c.startsWith("[审查通过")) return { label: "审查通过", tone: "ok" };
  if (c.startsWith("[方案提交")) return { label: "架构方案", tone: "info" };
  if (c.startsWith("[提交合入")) return { label: "提交合入", tone: "info" };
  if (msg.kind === "bug") return { label: "提报 Bug", tone: "warn" };
  if (msg.kind === "review" && msg.stance === "disagree") return { label: "审查打回", tone: "warn" };
  if (msg.kind === "review") return { label: "交付提审", tone: "info" };
  if (msg.kind === "delegate") return { label: "任务派发", tone: "info" };
  if (msg.kind === "contract") return { label: "接口变更", tone: "warn" };
  if (msg.kind === "ask") return { label: "发起提问", tone: "info" };
  if (msg.stance === "disagree") return { label: "提出异议", tone: "warn" };
  if (msg.stance === "agree") return { label: "表示赞同", tone: "ok" };
  if (msg.stance === "proposal") return { label: "方案建议", tone: "info" };
  return { label: "讨论回复", tone: "normal" };
}

/** Flatten all threads into a single chronological work-progress group chat stream. */
export function buildWorkGroupStream(
  threads: readonly {
    readonly threadId: string;
    readonly topic: string;
    readonly messages: readonly {
      readonly msgId: number;
      readonly senderId: string;
      readonly recipientId?: string | null;
      readonly kind: string;
      readonly stance?: string | null;
      readonly content: string;
      readonly createdAt?: string;
    }[];
  }[],
): GroupChatBubble[] {
  const out: GroupChatBubble[] = [];
  for (const th of threads) {
    for (const m of th.messages) {
      const badge = classifyMessageBadge(m);
      out.push({
        msgId: m.msgId,
        threadId: th.threadId,
        topic: th.topic,
        senderId: m.senderId,
        recipientId: m.recipientId ?? null,
        kind: m.kind,
        stance: m.stance ?? null,
        content: cleanDiscussionContent(m.content),
        actionTag: badge.label,
        tone: badge.tone,
        createdAt: m.createdAt,
      });
    }
  }
  out.sort((a, b) => a.msgId - b.msgId);
  return out;
}

export function formatDecisionTitle(title: string): string {
  if (title === "Approve Architecture & Dynamic Module Plan") return "确认架构与模块拆分方案";
  return title;
}

export function formatDecisionOption(option: string): string {
  return DECISION_OPTION_LABELS[option] ?? option;
}

export function formatAgentLabel(
  agentId: string,
  role?: string | null,
  moduleId?: string | null,
): string {
  if (agentId === "human") return "我";
  if (agentId === "system") return "系统";
  if (role && ROLE_LABELS[role]) {
    return moduleId ? `${ROLE_LABELS[role]} · ${moduleId}` : ROLE_LABELS[role]!;
  }
  if (agentId.startsWith("architect")) return "架构师";
  if (agentId.startsWith("qa")) return "测试 QA";
  if (agentId.startsWith("reviewer")) return "审查";
  const devMatch = /^dev-(.+)-\d+$/.exec(agentId);
  return devMatch?.[1] ? `开发 · ${devMatch[1]}` : agentId;
}

export function cleanDiscussionContent(raw: string): string {
  return raw
    .replace(/\n?When done, call submit_review\([^)]*\)\.?/gi, "")
    .replace(/^Review request for review_id=[^\s]+ \((commit [a-f0-9]+)\):\s*/i, "提交代码审查（$1）：")
    .replace(/^\[QA-[a-f0-9]+\]\s*/i, "")
    .replace(/^\[PLAN REJECTED\]\s*/i, "方案退回意见：")
    .replace(/^\[HUMAN RULING:\s*([^\]]+)\]\s*/i, "人类裁决（$1）：")
    .replace(/^\[DEADLOCK RESOLVED:\s*([^\]]+)\]\s*/i, "死锁已裁决（$1）：")
    .trim();
}

export function isBaselineRevision(rev: {
  readonly revId: number;
  readonly summary?: string | null;
  readonly sourceAgentId?: string | null;
}): boolean {
  return rev.revId === 1 && !rev.sourceAgentId && rev.summary === "Initial integration baseline";
}

export function countVerifiedRevisions(
  revisions: readonly {
    readonly revId: number;
    readonly summary?: string | null;
    readonly sourceAgentId?: string | null;
  }[],
): number {
  return revisions.filter((r) => !isBaselineRevision(r)).length;
}

export function computeStageIndex(snap: {
  readonly run?: { readonly status: string } | null;
  readonly modules?: readonly unknown[];
  readonly agents?: readonly { readonly role: string; readonly state: string }[];
  readonly openDecisions?: readonly unknown[];
  readonly revisions?: readonly {
    readonly revId: number;
    readonly summary?: string | null;
    readonly sourceAgentId?: string | null;
  }[];
} | null): number {
  if (!snap?.run) return -1;
  const st = snap.run.status;
  if (st === "delivered") return 4;
  if (st === "awaiting_delivery") return 3;
  if (st === "awaiting_plan") return 0;
  const verifiedRevs = countVerifiedRevisions(snap.revisions ?? []);
  const hasQaActive = (snap.agents ?? []).some(
    (a) => (a.role === "qa" || a.role === "reviewer") && a.state === "Working",
  );
  if (verifiedRevs > 0 && hasQaActive) return 2;
  if ((snap.modules?.length ?? 0) > 0) return 1;
  return 0;
}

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
  const { run, modules, agents, tickets, openDecisions, revisions, threads } = snap;
  const verifiedRevs = revisions.filter((r) => !isBaselineRevision(r));
  const latestVerified = verifiedRevs.length > 0 ? verifiedRevs[verifiedRevs.length - 1]! : null;
  const statusLabel = RUN_STATUS_LABELS[run.status] ?? run.status;

  const lines: string[] = [
    `### AI Team 进展简报`,
    `- **目标**：${run.goal}`,
    `- **当前进展**：**${statusLabel}** · 集成分支 \`${run.integrationBranch}\`（已验收合入 **${verifiedRevs.length}** 个版本${latestVerified ? `，最新 \`v${latestVerified.revId}\`` : ""}）`,
  ];

  if (run.totalTokens > 0 || run.totalCostUsd > 0) {
    const u = snap.usageStats;
    const hitPct = u && u.inputTokens > 0 ? ` · KV 缓存命中 ${Math.round(u.cacheHitRate * 100)}%` : "";
    const budget = u ? ` / 上限 $${u.budgetLimitUsd.toFixed(2)}` : "";
    lines.push(
      `- **用量与预算**：${run.totalTokens.toLocaleString()} tokens${hitPct} · 估算费用 $${run.totalCostUsd.toFixed(3)}${budget}`,
    );
  }

  if (snap.verification) {
    if (snap.verification.configured && snap.verification.command) {
      lines.push(`- **隐藏验收命令**：\`${snap.verification.command}\``);
    } else {
      lines.push(
        `- **⚠️ 验收提醒**：未自动检测到项目测试命令（当前仅代码审查，不代表自动单测通过；建议在审批或启动时指定 \`verification_command\`）。`,
      );
    }
  }

  if (agents.length > 0) {
    lines.push(
      `- **成员概况**：${agents
        .map(
          (a) =>
            `${formatAgentLabel(a.agentId, a.role, a.moduleId)}（${AGENT_STATE_LABELS[a.state] ?? a.state}）`,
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

  if (modules.length > 0) {
    lines.push("", "#### 模块边界划分");
    for (const m of modules) {
      const deps = m.dependsOn.length > 0 ? ` · 依赖 ${m.dependsOn.join(", ")}` : "";
      lines.push(
        `- **${m.name}** (\`${m.moduleId}\`)：写权限 \`${m.writeScope.join("`, `")}\`${deps}`,
      );
    }
  }

  if (openDecisions.length > 0) {
    lines.push("", "#### 等待你拍板");
    for (const d of openDecisions) {
      const opts = d.options.map((o) => `**${formatDecisionOption(o)}** (\`${o}\`)`).join(" / ");
      lines.push(
        `- **${formatDecisionTitle(d.title)}** [\`${d.decisionId}\`]\n  ${d.summary}\n  可选裁决：${opts}`,
      );
    }
  }

  const allMsgs = threads.flatMap((t) => t.messages);
  const keyMsgs = allMsgs.filter((m) => isKeyDiscussionMessage(m));
  const routineCount = allMsgs.length - keyMsgs.length;
  if (keyMsgs.length > 0 || routineCount > 0) {
    lines.push("", "#### 内部讨论要点");
    for (const m of keyMsgs.slice(-5)) {
      const to = m.recipientId ? ` → ${formatAgentLabel(m.recipientId)}` : "";
      const text = cleanDiscussionContent(m.content).replace(/\s+/g, " ").slice(0, 180);
      lines.push(`- **${formatAgentLabel(m.senderId)}${to}**：${text}`);
    }
    if (routineCount > 0) {
      lines.push(`- *另有 ${routineCount} 条常规进度同步已自动概括省略（可在协作简报面板展开查看）。*`);
    }
  }

  // Actionable next-step guidance
  let nextHint = "";
  if (openDecisions.length > 0) {
    nextHint = "请直接回复你的选择或修改意见（或在协作室点击拍板按钮），团队将立即继续推进。";
  } else if (run.status === "awaiting_delivery") {
    nextHint = latestVerified
      ? `全部验收已通过。你可以先审阅 \`v${latestVerified.revId}\` 的代码差异，确认无误后再交付至 \`${run.sourceBranch}\`。`
      : `全部验收已通过。确认无误后可交付至 \`${run.sourceBranch}\`。`;
  } else if (run.status === "running") {
    nextHint = "团队正在隔离工作区中推进；你可以随时插话指导、查看进度或暂停任务。";
  } else if (run.status === "paused") {
    nextHint = "任务当前已暂停，随时可以继续或终止。";
  } else if (run.status === "delivered") {
    nextHint = `变更已安全合并至 \`${run.sourceBranch}\`，本轮协作已闭环完成。`;
  }
  if (nextHint) {
    lines.push("", `> **下一步**：${nextHint}`);
  }

  return lines.join("\n");
}

/** Format a concise, readable Chinese summary of the effective AI Team configuration. */
export function summarizeConfigProfile(profile: TeamProfile, globalPath?: string): string {
  const { roles, models, policy, custom_roles: customRoles } = profile;
  const isoLabel = ISOLATION_MODE_LABELS[policy.isolation_mode] ?? policy.isolation_mode;
  const overrides = Object.entries(models.role_overrides);
  const efforts = Object.entries(models.role_reasoning_effort ?? {});
  const modOverrides = Object.entries(roles.module_overrides ?? {});

  const lines = [
    "### AI Team 当前生效配置",
    `- **团队编制**：架构师 ×${roles.architect} · 每模块开发 ×${roles.dev_per_module}（最大并行 ${policy.max_concurrent_agents}）· 测试 QA ×${roles.qa} · 审查 ×${roles.reviewer}${customRoles.length > 0 ? ` · 自定义角色 ${customRoles.length} 个` : ""}`,
    `- **全局默认模型**：\`${models.default_slot_id}\`${overrides.length > 0 ? `（角色覆盖：${overrides.map(([k, v]) => `${ROLE_LABELS[k] ?? k}=\`${v}\``).join("、")}）` : ""}`,
    ...(efforts.length > 0
      ? [`- **推理强度**：${efforts.map(([k, v]) => `${ROLE_LABELS[k] ?? k}=${v}`).join("、")}`]
      : []),
    ...(modOverrides.length > 0
      ? [`- **按模块人数覆盖**：${modOverrides.map(([m, c]) => `${m} ×${c}`).join("、")}`]
      : []),
    `- **安全护栏**：${isoLabel}；${policy.hide_tests_from_devs ? "开发时隐藏测试目录" : "开发可见测试"}；${policy.require_plan_approval ? "方案需先确认" : "方案自动开工"}；${policy.require_delivery_approval ? "交付主分支需确认" : "验收后自动交付"}`,
    `- **预算与上限**：单次预算上限 $${policy.budget_limit_usd} · 辩论上限 ${policy.max_debate_rounds} 轮 · 修复重试 ${policy.max_fix_retries} 次`,
  ];
  if (globalPath) lines.push(`- **全局配置文件**：\`${globalPath}\``);
  return lines.join("\n");
}

/** Format a readable Markdown list of discovered host plugins, skills, and MCP servers. */
export function summarizeInventory(inv: HostInventory): string {
  const lines = [
    `### 宿主可用装备清单（插件 ${inv.plugins.length} · Skills ${inv.skills.length} · MCP ${inv.mcpServers.length}）`,
  ];
  if (inv.plugins.length > 0) {
    lines.push(
      `- **Codex 插件**：${inv.plugins.map((p) => `${p.displayName} (\`${p.pluginId}\`)`).join("、")}`,
    );
  }
  if (inv.mcpServers.length > 0) {
    lines.push(
      `- **MCP 工具**：${inv.mcpServers.map((m) => `\`${m.serverId}\` (${m.transport})`).join("、")}`,
    );
  }
  if (inv.skills.length > 0) {
    lines.push(
      `- **Skills 技能**：${inv.skills.slice(0, 12).map((s) => `\`${s.name}\``).join("、")}${inv.skills.length > 12 ? ` 等共 ${inv.skills.length} 项` : ""}`,
    );
  }
  if (inv.plugins.length === 0 && inv.mcpServers.length === 0 && inv.skills.length === 0) {
    lines.push("- 暂未检测到其他宿主插件、MCP 工具或技能。");
  }
  return lines.join("\n");
}
