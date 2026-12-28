/** Base CollaborationBus infrastructure: provenance, state transitions, shared workflow helpers. */

import fs from "node:fs";
import path from "node:path";

import {
  RateLimitError,
  redactText,
  shortId,
  type AgentRecord,
  type AgentState,
  type DecisionTargetType,
  type DecisionTriggerReason,
  type McpToolResponse,
  type MergeQueueEntry,
  type MessageKind,
  type MessageRecord,
  type MessageStance,
  type TeamProfile,
  type ThreadKind,
  type TicketRecord,
  type TicketState,
} from "../domain/index.js";
import {
  GitRunner,
  RUNTIME_DIR_NAME,
  ScopeGuard,
  WorktreeManager,
} from "../git-plane/index.js";
import type { StateRepository } from "../storage/index.js";
import { ShadowVerifier } from "../verifier/index.js";
import { SlidingWindowRateLimiter, isFixRetryExceeded } from "./guards.js";
import { validateAgentTransition, validateTicketTransition } from "./state-machine.js";

export type WakeCallback = (agentId: string, reason: string) => Promise<void> | void;
export type MergeTriggerCallback = () => Promise<void> | void;
export type PlanApprovedCallback = (
  initialTickets: readonly Record<string, unknown>[],
) => Promise<readonly string[]> | readonly string[];

export interface CollaborationBusOptions {
  repoRoot: string;
  runId: string;
  store: StateRepository;
  profile: TeamProfile;
  worktrees?: WorktreeManager;
  scopeGuard?: ScopeGuard;
  verifier?: ShadowVerifier;
  runner?: GitRunner;
  rateLimiter?: SlidingWindowRateLimiter;
  defaultVerificationCommand?: readonly string[] | string;
  onWakeAgent?: WakeCallback;
  onMergeEnqueued?: MergeTriggerCallback;
  onPlanApproved?: PlanApprovedCallback;
}

export class BusBase {
  readonly repoRoot: string;
  readonly runId: string;
  readonly store: StateRepository;
  readonly profile: TeamProfile;
  readonly runner: GitRunner;
  readonly worktrees: WorktreeManager;
  readonly scopeGuard: ScopeGuard;
  readonly verifier: ShadowVerifier;
  readonly rateLimiter: SlidingWindowRateLimiter;
  protected defaultVerificationCommand: readonly string[] | string;
  protected onWakeAgent?: WakeCallback;
  protected onMergeEnqueued?: MergeTriggerCallback;
  onPlanApproved?: PlanApprovedCallback;

  constructor(options: CollaborationBusOptions) {
    this.repoRoot = path.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.profile = options.profile;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
    this.scopeGuard = options.scopeGuard ?? new ScopeGuard(this.runner);
    this.verifier = options.verifier ?? new ShadowVerifier(this.worktrees);
    this.rateLimiter = options.rateLimiter ?? new SlidingWindowRateLimiter();
    this.defaultVerificationCommand = options.defaultVerificationCommand ?? ["npm", "test"];
    this.onWakeAgent = options.onWakeAgent;
    this.onMergeEnqueued = options.onMergeEnqueued;
    this.onPlanApproved = options.onPlanApproved;
  }

  setWakeCallback(callback?: WakeCallback): void {
    this.onWakeAgent = callback;
  }

  setMergeTrigger(callback?: MergeTriggerCallback): void {
    this.onMergeEnqueued = callback;
  }

  setPlanApprovedCallback(callback?: PlanApprovedCallback): void {
    this.onPlanApproved = callback;
  }

  setDefaultVerificationCommand(command: readonly string[] | string): void {
    this.defaultVerificationCommand = command;
  }

  getDefaultVerificationCommand(): readonly string[] | string {
    return this.defaultVerificationCommand;
  }

  async notifyWake(agentId: string, reason: string): Promise<void> {
    if (this.onWakeAgent) await this.onWakeAgent(agentId, reason);
  }

  async notifyMergeEnqueued(): Promise<void> {
    if (this.onMergeEnqueued) await this.onMergeEnqueued();
  }

  async currentBaseline(): Promise<{
    revId: number;
    integrationSha: string;
    contractEpoch: number;
  }> {
    const run = this.store.getRun(this.runId);
    const latestRev = this.store.getLatestRevision(this.runId);
    const integrationSha = await this.runner.revParse(
      this.repoRoot,
      `refs/heads/${run.integrationBranch}`,
    );
    return { revId: latestRev?.revId ?? 0, integrationSha, contractEpoch: run.contractEpoch };
  }

  checkRateLimit(callerId: string): McpToolResponse | null {
    try {
      this.rateLimiter.checkAndRecord(callerId);
      return null;
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { ok: false, code: "RATE_LIMITED", data: { error: err.message }, directive: "CONTINUE" };
      }
      throw err;
    }
  }

  transitionAgent(
    agentId: string,
    targetState: AgentState,
    options?: { activeRunToken?: string | null; keepToken?: boolean; actor?: string },
  ): AgentRecord {
    const agent = this.store.getAgent(agentId);
    if (agent.state === targetState) return agent;
    validateAgentTransition(agent.state, targetState);
    const token = options?.keepToken ? agent.activeRunToken : (options?.activeRunToken ?? null);
    return this.store.setAgentTurnState(agentId, {
      state: targetState,
      activeRunToken: token,
      expectedVersion: agent.version,
      actor: options?.actor ?? "bus",
    });
  }

  transitionTicket(
    ticketId: string,
    targetState: TicketState,
    options?: {
      candidateSha?: string | null;
      failureLog?: string | null;
      incrementFails?: boolean;
      resetFails?: boolean;
      actor?: string;
    },
  ): TicketRecord {
    const ticket = this.store.getTicket(ticketId);
    if (ticket.state !== targetState) validateTicketTransition(ticket.state, targetState);
    return this.store.updateTicketState(ticketId, {
      state: targetState,
      candidateSha: options?.candidateSha,
      failureLog: options?.failureLog,
      incrementFails: options?.incrementFails,
      resetFails: options?.resetFails,
      expectedVersion: ticket.version,
      actor: options?.actor ?? "bus",
    });
  }

  ensureTicketInProgress(ticketId: string, actor: string): TicketRecord {
    const ticket = this.store.getTicket(ticketId);
    return ticket.state === "Open"
      ? this.transitionTicket(ticketId, "In_Progress", { actor })
      : ticket;
  }

  findActiveTicketForAgent(agentId: string, ticketId?: string | null): string | null {
    if (ticketId) return ticketId;
    const tickets = this.store.listTickets(this.runId, agentId);
    for (let i = tickets.length - 1; i >= 0; i -= 1) {
      const t = tickets[i]!;
      if (t.state === "In_Progress" || t.state === "Open") return t.ticketId;
    }
    return null;
  }

  newId(prefix: string, len = 8): string {
    return shortId(prefix, len);
  }

  extractAgentParticipants(messages: readonly MessageRecord[], extra: readonly string[] = []): string[] {
    const set = new Set<string>(
      messages.map((m) => m.senderId).filter((id) => id !== "human" && id !== "system"),
    );
    for (const id of extra) set.add(id);
    return [...set].sort();
  }

  async openThreadAndNotify(input: {
    kind: ThreadKind;
    topic: string;
    relatedTicketId?: string | null;
    requiredVoters?: readonly string[];
    senderId: string;
    recipientId: string | null;
    messageKind: MessageKind;
    stance?: MessageStance | null;
    content: string;
    basedOnRevId: number;
    commitSha?: string | null;
    wakeTargets: readonly string[];
    wakeReason: string;
    actor?: string;
  }): Promise<string> {
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: input.kind,
      topic: input.topic,
      relatedTicketId: input.relatedTicketId ?? null,
      maxRounds: this.profile.policy.max_debate_rounds,
      requiredVoters: input.requiredVoters,
      actor: input.actor ?? input.senderId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.senderId,
      recipientId: input.recipientId,
      kind: input.messageKind,
      stance: input.stance ?? "neutral",
      content: input.content,
      basedOnRevId: input.basedOnRevId,
      commitSha: input.commitSha ?? null,
    });
    for (const target of input.wakeTargets) {
      await this.notifyWake(target, input.wakeReason.replace("{threadId}", threadId));
    }
    return threadId;
  }

  async enqueueTicketForMerge(input: {
    ticketId: string;
    ownerAgentId: string;
    branchName: string;
    candidateSha: string;
    basedOnRevId: number;
    contractEpoch: number;
    actor: string;
    updateCandidateSha?: boolean;
  }): Promise<MergeQueueEntry> {
    this.transitionTicket(input.ticketId, "Queued_Merge", {
      ...(input.updateCandidateSha ? { candidateSha: input.candidateSha } : {}),
      actor: input.actor,
    });
    const entry = this.store.enqueueMerge({
      runId: this.runId,
      ticketId: input.ticketId,
      agentId: input.ownerAgentId,
      branchName: input.branchName,
      candidateSha: input.candidateSha,
      basedOnRevId: input.basedOnRevId,
      contractEpoch: input.contractEpoch,
      actor: input.actor,
    });
    await this.notifyMergeEnqueued();
    return entry;
  }

  recordFailureAndMaybeEscalate(input: {
    ticketId: string;
    agentId: string;
    failureLog: string;
    actor: string;
    triggerReason: DecisionTriggerReason;
    title: (fails: number, max: number, ticket: TicketRecord) => string;
    summary: string;
    options: readonly string[];
    evidence: (ticket: TicketRecord) => Record<string, unknown>;
  }): { ticket: TicketRecord; decisionId: string | null } {
    const updated = this.transitionTicket(input.ticketId, "In_Progress", {
      failureLog: input.failureLog,
      incrementFails: true,
      actor: input.actor,
    });
    const maxRetries = this.profile.policy.max_fix_retries;
    if (!isFixRetryExceeded(updated.consecutiveFails, maxRetries)) {
      return { ticket: updated, decisionId: null };
    }
    this.transitionTicket(input.ticketId, "Blocked_Human", { actor: "bus" });
    this.transitionAgent(input.agentId, "Blocked_Human", { actor: "bus" });
    const decisionId = this.newId("D");
    this.store.createHumanDecision({
      decisionId,
      runId: this.runId,
      triggerReason: input.triggerReason,
      targetType: "ticket",
      targetId: input.ticketId,
      title: input.title(updated.consecutiveFails, maxRetries, updated),
      summary: input.summary,
      options: input.options,
      evidence: input.evidence(updated),
      actor: "bus",
    });
    return { ticket: updated, decisionId };
  }

  async unblockAndWakeAgent(agentId: string, reason: string): Promise<void> {
    const agent = this.store.getAgent(agentId);
    if (agent.state === "Blocked_Human") {
      this.transitionAgent(agentId, "Idle", { actor: "human" });
    }
    await this.notifyWake(agentId, reason);
  }

  async writeHandoff(input: {
    callerId: string;
    summary: string;
    nextSteps: readonly string[];
    openQuestions?: readonly string[];
  }): Promise<McpToolResponse> {
    const relPath = `${RUNTIME_DIR_NAME}/handoffs/${input.callerId}.md`;
    const fullPath = path.join(this.repoRoot, RUNTIME_DIR_NAME, "handoffs", `${input.callerId}.md`);
    const lines = [
      `# Handoff: ${input.callerId}`,
      "",
      "## Summary",
      redactText(input.summary.trim()),
      "",
      "## Next Steps",
      ...input.nextSteps.map((s) => `- ${redactText(s)}`),
      "",
      "## Open Questions",
      ...(input.openQuestions ?? []).map((q) => `- ${redactText(q)}`),
      "",
    ];

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, lines.join("\n"), "utf8");

    this.store.recordEvent(this.runId, "HandoffSaved", input.callerId, {
      agentId: input.callerId,
      payload: { path: relPath },
    });
    return { ok: true, code: "HANDOFF_SAVED", data: { path: relPath }, directive: "EXIT_TURN" };
  }

  async escalateToHuman(input: {
    callerId: string;
    reason: string;
    summary: string;
    options: readonly string[];
    recommended?: string | null;
    targetType?: DecisionTargetType;
    targetId?: string | null;
  }): Promise<McpToolResponse> {
    const decisionId = this.newId("D");
    const decision = this.store.createHumanDecision({
      decisionId,
      runId: this.runId,
      triggerReason: "agent_escalated",
      targetType: input.targetType ?? "agent",
      targetId: input.targetId ?? input.callerId,
      title: `Agent ${input.callerId} escalation: ${input.reason}`,
      summary: input.summary,
      options: input.options.length > 0 ? input.options : ["Proceed", "Cancel"],
      evidence: {
        reason: input.reason,
        recommended: input.recommended ?? null,
        caller_id: input.callerId,
      },
      actor: input.callerId,
    });
    this.transitionAgent(input.callerId, "Blocked_Human", { actor: input.callerId });
    return {
      ok: true,
      code: "ESCALATED_TO_HUMAN",
      data: { decision_id: decision.decisionId },
      directive: "SUSPEND_NOW_WRITE_HANDOFF",
    };
  }

  /**
   * Append a structured handoff/progress update into the team work-group stream.
   * Uses `recipientId` (default `"human"`) so informational feed items NEVER pollute unrelated agents' unread inboxes.
   */
  postProgressFeed(input: {
    senderId: string;
    recipientId?: string;
    kind: MessageKind;
    stance?: MessageStance;
    content: string;
    basedOnRevId: number;
    commitSha?: string | null;
    relatedTicketId?: string | null;
  }): string {
    const existing = this.store
      .listThreads(this.runId)
      .find((t) => t.topic === "团队工作进度群");
    let threadId: string;
    if (existing) {
      threadId = existing.threadId;
    } else {
      threadId = this.newId("TH");
      this.store.createThread({
        threadId,
        runId: this.runId,
        kind: "question",
        topic: "团队工作进度群",
        relatedTicketId: input.relatedTicketId ?? null,
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: input.senderId,
      });
    }
    const msg = this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.senderId,
      recipientId: input.recipientId ?? "human",
      kind: input.kind,
      stance: input.stance ?? "neutral",
      content: input.content,
      basedOnRevId: input.basedOnRevId,
      commitSha: input.commitSha ?? null,
    });
    if ((input.recipientId ?? "human") === "human") {
      this.store.markMessagesRead(this.runId, [msg.msgId], "bus");
    }
    return threadId;
  }
}
