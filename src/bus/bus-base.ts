/** Base CollaborationBus infrastructure: provenance, state transitions, handoffs, escalations. */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  redactText,
  type AgentRecord,
  type AgentState,
  type DecisionTargetType,
  type McpToolResponse,
  type TeamProfile,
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
import { SlidingWindowRateLimiter } from "./guards.js";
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
  protected readonly runner: GitRunner;
  protected readonly worktrees: WorktreeManager;
  protected readonly scopeGuard: ScopeGuard;
  protected readonly verifier: ShadowVerifier;
  protected readonly rateLimiter: SlidingWindowRateLimiter;
  protected defaultVerificationCommand: readonly string[] | string;
  protected onWakeAgent?: WakeCallback;
  protected onMergeEnqueued?: MergeTriggerCallback;
  protected onPlanApproved?: PlanApprovedCallback;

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

  protected async notifyWake(agentId: string, reason: string): Promise<void> {
    if (this.onWakeAgent) {
      await this.onWakeAgent(agentId, reason);
    }
  }

  protected async notifyMergeEnqueued(): Promise<void> {
    if (this.onMergeEnqueued) {
      await this.onMergeEnqueued();
    }
  }

  protected async currentBaseline(): Promise<{
    revId: number;
    integrationSha: string;
    contractEpoch: number;
  }> {
    const run = this.store.getRun(this.runId);
    const latestRev = this.store.getLatestRevision(this.runId);
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const integrationSha = await this.runner.revParse(this.repoRoot, integrationRef);
    return {
      revId: latestRev?.revId ?? 0,
      integrationSha,
      contractEpoch: run.contractEpoch,
    };
  }

  protected transitionAgent(
    agentId: string,
    targetState: AgentState,
    options?: { activeRunToken?: string | null; keepToken?: boolean; actor?: string },
  ): AgentRecord {
    const agent = this.store.getAgent(agentId);
    if (agent.state === targetState) {
      return agent;
    }
    validateAgentTransition(agent.state, targetState);
    const token = options?.keepToken
      ? agent.activeRunToken
      : (options?.activeRunToken ?? null);
    return this.store.setAgentTurnState(agentId, {
      state: targetState,
      activeRunToken: token,
      expectedVersion: agent.version,
      actor: options?.actor ?? "bus",
    });
  }

  protected transitionTicket(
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
    if (ticket.state !== targetState) {
      validateTicketTransition(ticket.state, targetState);
    }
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

  protected newId(prefix: string): string {
    return `${prefix}-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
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
    return {
      ok: true,
      code: "HANDOFF_SAVED",
      data: { path: relPath },
      directive: "EXIT_TURN",
    };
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
    const targetId = input.targetId ?? input.callerId;
    const decision = this.store.createHumanDecision({
      decisionId,
      runId: this.runId,
      triggerReason: "agent_escalated",
      targetType: input.targetType ?? "agent",
      targetId,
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
}
