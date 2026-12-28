/** Domain contracts for HarnessAdapter, WakeupContextPack, and MCP tool responses. */

import type { ExternalMcpServerConfig, ReasoningEffort } from "./config.js";
import type { AgentRole } from "./enums.js";
import type { MessageRecord, TicketRecord } from "./models.js";

export type NormalizedEventKind =
  | "thought"
  | "tool_call"
  | "file_edit"
  | "command"
  | "usage"
  | "error"
  | "done";

export const MAX_THREAD_HISTORY_MESSAGES = 12;

export interface AdapterCapabilities {
  readonly supportsResume: boolean;
  readonly supportsMcpInjection: boolean;
  readonly supportsPermissionHook: boolean;
  readonly reportsUsage: boolean;
  readonly supportsSandbox: boolean;
}

export interface SecurityPolicy {
  readonly worktreeRoot: string;
  readonly writeScope: readonly string[];
  readonly readContracts: readonly string[];
  readonly frozenPaths: readonly string[];
  readonly disableNativeSubagents: boolean;
  readonly turnTimeoutSeconds: number;
  readonly extraMcpServers: readonly ExternalMcpServerConfig[];
  readonly enabledHostPlugins: readonly string[];
  readonly disabledHostPlugins: readonly string[];
  readonly requiredToolPrefixes: readonly string[];
  readonly reasoningEffort?: ReasoningEffort | null;
}

export interface NormalizedEvent {
  readonly kind: NormalizedEventKind;
  readonly summary: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly tokens: number;
  readonly costUsd: number;
}

export interface McpToolResponse {
  readonly ok: boolean;
  readonly code: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly directive: string;
}

export interface McpToolCaller {
  callTool(
    turnToken: string,
    toolName: string,
    argumentsObj: Readonly<Record<string, unknown>>,
  ): Promise<McpToolResponse>;
}

/** Canonical collaboration MCP tool names shared across MCP server and adapters. */
export const COLLABORATION_MCP_TOOL_NAMES = [
  "propose_plan",
  "delegate",
  "ask",
  "reply",
  "write_handoff",
  "run_verification",
  "submit_work",
  "request_review",
  "submit_review",
  "report_bug",
  "signoff_qa",
  "propose_contract_change",
  "escalate_to_human",
] as const;

export function defaultFrozenPathsForRole(role: AgentRole): readonly string[] {
  if (role === "developer") return ["contracts/**", "tests/**"];
  if (role === "qa") return ["src/**", "contracts/**"];
  if (role === "reviewer") return ["**"];
  if (role === "architect") return ["src/**", "tests/**"];
  return ["contracts/**", "tests/**"];
}

export interface ThreadHistorySlice {
  readonly threadId: string;
  readonly topic: string;
  readonly state: string;
  readonly debateRound: number;
  readonly maxRounds: number;
  readonly foldedEarlierCount: number;
  readonly recentMessages: readonly MessageRecord[];
}

export interface WakeupContextPack {
  readonly runId: string;
  readonly goal: string;
  readonly agentId: string;
  readonly role: AgentRole;
  readonly roleTitle: string;
  readonly roleInstructions: string;
  readonly moduleId: string | null;
  readonly turnToken: string;
  readonly nativeSessionId: string | null;
  readonly writeScope: readonly string[];
  readonly readContracts: readonly string[];
  readonly frozenPaths: readonly string[];
  readonly equippedMcpServers: readonly string[];
  readonly equippedSkills: readonly (readonly [string, string])[];
  readonly requiredToolPrefixes: readonly string[];

  readonly integrationRevId: number;
  readonly integrationSha: string;
  readonly contractEpoch: number;
  readonly contractEpochChanged: boolean;

  readonly handoffNotes: string;

  readonly unreadMessages: readonly MessageRecord[];
  readonly threadHistories: readonly ThreadHistorySlice[];

  readonly activeTickets: readonly TicketRecord[];
  readonly lastFailureLogTail: string;
  readonly humanDirective: string;
}

/**
 * Render the byte-stable, immutable static prefix (Role Charter, Scope Rules, Equipped Skills).
 * Placing this strictly first (or in the `system` message) maximizes OpenAI / DeepSeek / Anthropic
 * KV Prefix Cache hit rates across turns and wakeups.
 */
export function renderStaticSystemPrompt(pack: WakeupContextPack): string {
  const lines: string[] = [
    "=== 1. ROLE CHARTER & CONSTRAINTS ===",
    `project_goal: ${pack.goal || "(see active tickets)"}`,
    `agent_id: ${pack.agentId} | role: ${pack.role} | module: ${pack.moduleId ?? "global"}`,
    `write_scope: ${pack.writeScope.join(", ") || "(read-only)"}`,
    `read_contracts: ${pack.readContracts.join(", ") || "(none)"}`,
    `frozen_paths: ${pack.frozenPaths.join(", ") || "(none)"}`,
  ];
  if (pack.roleTitle || pack.roleInstructions) {
    lines.push(`custom_role: ${pack.roleTitle || pack.role} — ${pack.roleInstructions}`.trim());
  }
  if (pack.equippedMcpServers.length > 0) {
    lines.push(`equipped_mcp_servers: ${pack.equippedMcpServers.join(", ")}`);
  }
  if (pack.requiredToolPrefixes.length > 0) {
    const req = pack.requiredToolPrefixes.join(", ");
    lines.push(
      `MANDATORY_TOOL_GATE: Before completing work you MUST actually invoke external tool(s) matching [${req}]. Self-reporting without real tool calls will be rejected.`,
    );
  }
  if (pack.equippedSkills.length > 0) {
    lines.push("", "=== EQUIPPED ROLE SKILLS ===");
    for (const [skillName, skillBody] of pack.equippedSkills) {
      lines.push(`--- Skill: ${skillName} ---`, skillBody);
    }
  }
  lines.push(
    "RULES: Never modify files outside write_scope; never invoke native subagents; on directive SUSPEND_NOW_WRITE_HANDOFF call write_handoff then exit immediately.",
  );
  return lines.join("\n");
}

/**
 * Render ONLY the dynamic per-turn delta (baseline, unread messages deduplicated against thread
 * histories, active tickets, and failure tail). Keeps KV-cache prefix untouched and avoids
 * resending duplicate unread messages or stale handoff notes on resumed turns.
 */
export function renderDynamicTurnPrompt(pack: WakeupContextPack, incremental = false): string {
  const lines: string[] = [];

  if (incremental) {
    lines.push(`=== INCREMENTAL WAKEUP (${pack.agentId}) ===`);
  }

  lines.push(
    "=== 2. INTEGRATION BASELINE ===",
    `integration_rev=v${pack.integrationRevId} git_sha=${pack.integrationSha} contract_epoch=${pack.contractEpoch}`,
  );
  if (pack.contractEpochChanged) {
    lines.push("WARNING: CONTRACT_EPOCH_CHANGED — review updated contracts before coding.");
  }

  const handoff = pack.handoffNotes.trim();
  if (!incremental || handoff) {
    lines.push("", "=== 3. LAST HANDOFF NOTES ===", handoff || "(empty — first wakeup)");
  }

  lines.push("", "=== 4. INBOX & ACTIVE THREADS ===");
  const unreadIds = new Set(pack.unreadMessages.map((m) => m.msgId));
  if (pack.unreadMessages.length === 0 && pack.threadHistories.length === 0) {
    lines.push("(no unread messages)");
  }
  for (const msg of pack.unreadMessages) {
    lines.push(
      `[UNREAD #${msg.msgId} thread=${msg.threadId} v${msg.basedOnRevId}] ${msg.senderId} (${msg.kind}/${msg.stance ?? "-"}): ${msg.content}`,
    );
  }
  for (const th of pack.threadHistories) {
    // Deduplicate: skip messages already emitted in UNREAD above to prevent 2x token bloat.
    const priorMsgs = th.recentMessages.filter((m) => !unreadIds.has(m.msgId));
    const shownPrior = incremental ? priorMsgs.slice(-3) : priorMsgs;
    if (shownPrior.length === 0 && th.foldedEarlierCount === 0) continue;
    lines.push(
      `[THREAD ${th.threadId} state=${th.state} round=${th.debateRound}/${th.maxRounds}] ${th.topic}`,
    );
    const omitted = th.foldedEarlierCount + (priorMsgs.length - shownPrior.length);
    if (omitted > 0) {
      lines.push(`  ... (${omitted} earlier messages folded) ...`);
    }
    for (const msg of shownPrior) {
      lines.push(`  - ${msg.senderId} (v${msg.basedOnRevId}, ${msg.stance ?? "-"}): ${msg.content}`);
    }
  }

  lines.push("", "=== 5. ACTIVE TICKETS & HUMAN DIRECTIVES ===");
  if (pack.humanDirective.trim()) {
    lines.push(`[HUMAN DIRECTIVE] ${pack.humanDirective.trim()}`);
  }
  if (pack.activeTickets.length === 0) {
    lines.push("(no active tickets)");
  }
  for (const t of pack.activeTickets) {
    const obj = incremental && t.objective.length > 180 ? `${t.objective.slice(0, 179)}…` : t.objective;
    lines.push(
      `- ${t.ticketId} [${t.kind}/${t.state}] (v${t.basedOnRevId}, fails=${t.consecutiveFails}): ${t.title} — ${obj}`,
    );
    if (t.humanGuidance) {
      lines.push(`  [HUMAN DIRECTIVE] ${t.humanGuidance}`);
    }
  }
  if (pack.lastFailureLogTail.trim()) {
    lines.push("LAST_FAILURE_LOG_TAIL:", pack.lastFailureLogTail.trim());
  }

  return lines.join("\n");
}

/**
 * Render the 5-section wakeup prompt deterministically (`Static-First` on initial turn,
 * compact deduplicated delta on `incremental` resumed turns).
 */
export function renderWakeupPrompt(pack: WakeupContextPack, incremental = false): string {
  if (incremental) {
    return renderDynamicTurnPrompt(pack, true);
  }
  return `${renderStaticSystemPrompt(pack)}\n\n${renderDynamicTurnPrompt(pack, false)}`;
}
