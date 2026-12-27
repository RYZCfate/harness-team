/** Row-to-domain mappers and UTC timestamp utilities for SQLite rows. */

import {
  StorageError,
  type AgentRecord,
  type AgentRole,
  type AgentState,
  type DecisionStatus,
  type DecisionTargetType,
  type DecisionTriggerReason,
  type EventRecord,
  type HumanDecisionRecord,
  type MergeQueueEntry,
  type MergeQueueStatus,
  type MessageKind,
  type MessageRecord,
  type MessageStance,
  type ModuleRecord,
  type RevisionRecord,
  type RunRecord,
  type RunStatus,
  type ThreadKind,
  type ThreadRecord,
  type ThreadState,
  type TicketKind,
  type TicketRecord,
  type TicketState,
  type WaitEdgeRecord,
  type WaitEdgeState,
} from "../domain/index.js";

export type SqlRow = Record<string, unknown>;

export function utcNowIso(): string {
  return new Date().toISOString();
}

function asStr(val: unknown): string {
  return String(val ?? "");
}

function asNullableStr(val: unknown): string | null {
  return val === null || val === undefined ? null : String(val);
}

function asNum(val: unknown): number {
  return Number(val ?? 0);
}

function asNullableNum(val: unknown): number | null {
  return val === null || val === undefined ? null : Number(val);
}

function parseJsonColumn(raw: unknown, fallback: string): unknown {
  try {
    return JSON.parse(asStr(raw) || fallback) as unknown;
  } catch (err) {
    throw new StorageError(`Corrupted JSON column in SQLite row: ${String(err)}`);
  }
}

function loadStrArray(raw: unknown): readonly string[] {
  const parsed = parseJsonColumn(raw, "[]");
  return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
}

function loadRecord(raw: unknown): Readonly<Record<string, unknown>> {
  const parsed = parseJsonColumn(raw, "{}");
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
  return parsed as Record<string, unknown>;
}

function loadStrRecord(raw: unknown): Readonly<Record<string, string>> {
  const rec = loadRecord(raw);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    out[k] = String(v);
  }
  return out;
}

export function rowToRun(row: SqlRow): RunRecord {
  return {
    runId: asStr(row.run_id),
    goal: asStr(row.goal),
    repoRoot: asStr(row.repo_root),
    sourceBranch: asStr(row.source_branch),
    sourceHeadSha: asStr(row.source_head_sha),
    integrationBranch: asStr(row.integration_branch),
    status: asStr(row.status) as RunStatus,
    contractEpoch: asNum(row.contract_epoch),
    profileSnapshot: asStr(row.profile_snapshot),
    totalCostUsd: asNum(row.total_cost_usd),
    totalTokens: asNum(row.total_tokens),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at),
  };
}

export function rowToRevision(row: SqlRow): RevisionRecord {
  return {
    revId: asNum(row.rev_id),
    runId: asStr(row.run_id),
    gitSha: asStr(row.git_sha),
    parentSha: asNullableStr(row.parent_sha),
    contractEpoch: asNum(row.contract_epoch),
    sourceTicketId: asNullableStr(row.source_ticket_id),
    sourceAgentId: asNullableStr(row.source_agent_id),
    moduleId: asNullableStr(row.module_id),
    summary: asStr(row.summary),
    rationale: asStr(row.rationale),
    fixedBugIds: loadStrArray(row.fixed_bug_ids_json),
    filesChanged: loadStrArray(row.files_changed_json),
    diffStat: asStr(row.diff_stat),
    createdAt: asStr(row.created_at),
  };
}

export function rowToModule(row: SqlRow): ModuleRecord {
  return {
    moduleId: asStr(row.module_id),
    runId: asStr(row.run_id),
    name: asStr(row.name),
    writeScope: loadStrArray(row.write_scope_json),
    contractPaths: loadStrArray(row.contract_paths_json),
    dependsOn: loadStrArray(row.depends_on_json),
  };
}

export function rowToAgent(row: SqlRow): AgentRecord {
  return {
    agentId: asStr(row.agent_id),
    runId: asStr(row.run_id),
    role: asStr(row.role) as AgentRole,
    moduleId: asNullableStr(row.module_id),
    slotId: asStr(row.slot_id),
    state: asStr(row.state) as AgentState,
    worktreePath: asNullableStr(row.worktree_path),
    branchName: asNullableStr(row.branch_name),
    currentRevId: asNum(row.current_rev_id),
    lastGreenSha: asNullableStr(row.last_green_sha),
    nativeSessionId: asNullableStr(row.native_session_id),
    activeRunToken: asNullableStr(row.active_run_token),
    writeScope: loadStrArray(row.write_scope_json),
    readContracts: loadStrArray(row.read_contracts_json),
    version: asNum(row.version),
    updatedAt: asStr(row.updated_at),
  };
}

export function rowToTicket(row: SqlRow): TicketRecord {
  return {
    ticketId: asStr(row.ticket_id),
    runId: asStr(row.run_id),
    kind: asStr(row.kind) as TicketKind,
    title: asStr(row.title),
    objective: asStr(row.objective),
    moduleId: asNullableStr(row.module_id),
    creatorAgentId: asStr(row.creator_agent_id),
    assigneeAgentId: asStr(row.assignee_agent_id),
    state: asStr(row.state) as TicketState,
    basedOnRevId: asNum(row.based_on_rev_id),
    basedOnSha: asStr(row.based_on_sha),
    contractEpoch: asNum(row.contract_epoch),
    reproCommand: asNullableStr(row.repro_command),
    consecutiveFails: asNum(row.consecutive_fails),
    lastFailureLog: asStr(row.last_failure_log),
    humanGuidance: asStr(row.human_guidance),
    candidateSha: asNullableStr(row.candidate_sha),
    version: asNum(row.version),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at),
  };
}

export function rowToMergeEntry(row: SqlRow): MergeQueueEntry {
  return {
    queueId: asNum(row.queue_id),
    runId: asStr(row.run_id),
    ticketId: asStr(row.ticket_id),
    agentId: asStr(row.agent_id),
    branchName: asStr(row.branch_name),
    candidateSha: asStr(row.candidate_sha),
    basedOnRevId: asNum(row.based_on_rev_id),
    contractEpoch: asNum(row.contract_epoch),
    status: asStr(row.status) as MergeQueueStatus,
    priority: asNum(row.priority),
    attemptCount: asNum(row.attempt_count),
    mergedRevId: asNullableNum(row.merged_rev_id),
    lastError: asNullableStr(row.last_error),
    enqueuedAt: asStr(row.enqueued_at),
    finishedAt: asNullableStr(row.finished_at),
  };
}

export function rowToThread(row: SqlRow): ThreadRecord {
  return {
    threadId: asStr(row.thread_id),
    runId: asStr(row.run_id),
    kind: asStr(row.kind) as ThreadKind,
    topic: asStr(row.topic),
    relatedTicketId: asNullableStr(row.related_ticket_id),
    state: asStr(row.state) as ThreadState,
    debateRound: asNum(row.debate_round),
    maxRounds: asNum(row.max_rounds),
    requiredVoters: loadStrArray(row.required_voters_json),
    votes: loadStrRecord(row.votes_json),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at),
  };
}

export function rowToMessage(row: SqlRow): MessageRecord {
  const stanceRaw = asNullableStr(row.stance);
  return {
    msgId: asNum(row.msg_id),
    threadId: asStr(row.thread_id),
    runId: asStr(row.run_id),
    senderId: asStr(row.sender_id),
    recipientId: asNullableStr(row.recipient_id),
    kind: asStr(row.kind) as MessageKind,
    stance: stanceRaw as MessageStance | null,
    content: asStr(row.content),
    basedOnRevId: asNum(row.based_on_rev_id),
    commitSha: asNullableStr(row.commit_sha),
    isRead: Boolean(row.is_read),
    createdAt: asStr(row.created_at),
  };
}

export function rowToWaitEdge(row: SqlRow): WaitEdgeRecord {
  return {
    edgeId: asNum(row.edge_id),
    runId: asStr(row.run_id),
    waiterAgentId: asStr(row.waiter_agent_id),
    targetAgentId: asStr(row.target_agent_id),
    threadId: asStr(row.thread_id),
    state: asStr(row.state) as WaitEdgeState,
    createdAt: asStr(row.created_at),
    resolvedAt: asNullableStr(row.resolved_at),
  };
}

export function rowToDecision(row: SqlRow): HumanDecisionRecord {
  return {
    decisionId: asStr(row.decision_id),
    runId: asStr(row.run_id),
    triggerReason: asStr(row.trigger_reason) as DecisionTriggerReason,
    targetType: asStr(row.target_type) as DecisionTargetType,
    targetId: asStr(row.target_id),
    status: asStr(row.status) as DecisionStatus,
    title: asStr(row.title),
    summary: asStr(row.summary),
    evidence: loadRecord(row.evidence_json),
    options: loadStrArray(row.options_json),
    chosenOption: asNullableStr(row.chosen_option),
    humanGuidance: asNullableStr(row.human_guidance),
    createdAt: asStr(row.created_at),
    resolvedAt: asNullableStr(row.resolved_at),
  };
}

export function rowToEvent(row: SqlRow): EventRecord {
  return {
    seq: asNum(row.seq),
    runId: asStr(row.run_id),
    eventType: asStr(row.event_type),
    actor: asStr(row.actor),
    agentId: asNullableStr(row.agent_id),
    revId: asNullableNum(row.rev_id),
    payload: loadRecord(row.payload_json),
    createdAt: asStr(row.created_at),
  };
}
