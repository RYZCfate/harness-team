/** Event-driven WakeupScheduler with Sync-Before-Wake, concurrency, timeout, tool & budget guards. */

import { randomUUID } from "node:crypto";
import path from "node:path";

import type { HarnessAdapter } from "../adapters/index.js";
import {
  CollaborationBus,
  defaultFrozenPathsForRole,
  isBudgetExceeded,
  validateAgentTransition,
} from "../bus/index.js";
import {
  resolveLoadoutForAgent,
  type ExternalMcpServerConfig,
  type MergeOutcome,
  type NormalizedEvent,
  type SecurityPolicy,
  type TeamProfile,
} from "../domain/index.js";
import type { GitRunner, MergeGate, WorktreeManager } from "../git-plane/index.js";
import type { TurnTokenRegistry } from "../mcp/index.js";
import type { StateRepository } from "../storage/index.js";
import { ContextPackAssembler } from "./context-pack.js";

class AsyncSemaphore {
  private available: number;
  private readonly waiters: (() => void)[] = [];

  constructor(maxConcurrent: number) {
    this.available = Math.max(1, maxConcurrent);
  }

  async acquire(): Promise<void> {
    if (this.available > 0) {
      this.available -= 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.waiters.push(resolve);
    });
  }

  release(): void {
    const next = this.waiters.shift();
    if (next) {
      next();
    } else {
      this.available += 1;
    }
  }
}

export interface WakeupSchedulerOptions {
  repoRoot: string;
  runId: string;
  store: StateRepository;
  profile: TeamProfile;
  bus: CollaborationBus;
  tokens: TurnTokenRegistry;
  adapter: HarnessAdapter;
  worktrees: WorktreeManager;
  mergeGate?: MergeGate;
  verificationCommand?: readonly string[] | string;
  mcpEndpoint?: string;
  runner?: GitRunner;
  extraMcpResolver?: (
    requestedIds: readonly string[],
    registeredMcps: readonly ExternalMcpServerConfig[],
  ) => ExternalMcpServerConfig[];
  onStateChange?: () => void;
  onLiveEvent?: (agentId: string, event: NormalizedEvent) => void;
}

export class WakeupScheduler {
  private readonly repoRoot: string;
  private readonly runId: string;
  private readonly store: StateRepository;
  private readonly profile: TeamProfile;
  private readonly bus: CollaborationBus;
  private readonly tokens: TurnTokenRegistry;
  private readonly adapter: HarnessAdapter;
  private readonly worktrees: WorktreeManager;
  private readonly mergeGate?: MergeGate;
  private readonly verificationCommand: readonly string[] | string;
  private readonly mcpEndpoint: string;
  private readonly runner: GitRunner;
  private readonly extraMcpResolver?: (
    requestedIds: readonly string[],
    registeredMcps: readonly ExternalMcpServerConfig[],
  ) => ExternalMcpServerConfig[];
  private readonly onStateChange?: () => void;
  private readonly onLiveEvent?: (agentId: string, event: NormalizedEvent) => void;
  private readonly assembler: ContextPackAssembler;

  private readonly semaphore: AsyncSemaphore;
  private readonly pendingWakes: string[] = [];
  private readonly inFlight = new Set<string>();
  private readonly activeTokens = new Set<string>();
  private readonly rewakeAfterTurn = new Set<string>();
  private mergeDirty = false;
  private readonly eventHistory: (readonly [string, NormalizedEvent])[] = [];
  private readonly stallAlertedTickets = new Set<string>();
  private readonly missingToolStrikes = new Map<string, number>();

  constructor(options: WakeupSchedulerOptions) {
    this.repoRoot = path.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.profile = options.profile;
    this.bus = options.bus;
    this.tokens = options.tokens;
    this.adapter = options.adapter;
    this.worktrees = options.worktrees;
    this.mergeGate = options.mergeGate;
    this.verificationCommand = options.verificationCommand ?? ["npm", "test"];
    this.mcpEndpoint = options.mcpEndpoint ?? "in-process://mcp";
    this.runner = options.runner ?? options.worktrees.runner;
    this.extraMcpResolver = options.extraMcpResolver;
    this.onStateChange = options.onStateChange;
    this.onLiveEvent = options.onLiveEvent;
    this.assembler = new ContextPackAssembler({
      repoRoot: this.repoRoot,
      runId: this.runId,
      store: this.store,
      runner: this.runner,
      profile: this.profile,
    });
    this.semaphore = new AsyncSemaphore(this.profile.policy.max_concurrent_agents);

    this.bus.setWakeCallback((aid, reason) => this.enqueueWake(aid, reason));
    this.bus.setMergeTrigger(() => this.requestMergeDrain());
  }

  get recordedEvents(): readonly (readonly [string, NormalizedEvent])[] {
    return [...this.eventHistory];
  }

  private emitChange(): void {
    this.onStateChange?.();
  }

  enqueueWake(agentId: string, _reason = ""): void {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return;
    }
    if (!this.pendingWakes.includes(agentId)) {
      this.pendingWakes.push(agentId);
    }
  }

  requestMergeDrain(): void {
    this.mergeDirty = true;
  }

  async cancelAllActiveTurns(): Promise<void> {
    this.pendingWakes.length = 0;
    this.rewakeAfterTurn.clear();
    const tokens = [...this.activeTokens];
    await Promise.all(tokens.map((tok) => this.adapter.cancel(tok)));
  }

  private enforceBudgetGuard(): boolean {
    const run = this.store.getRun(this.runId);
    if (!isBudgetExceeded(run.totalCostUsd, this.profile.policy.budget_limit_usd)) {
      return true;
    }
    if (run.status !== "paused") {
      this.store.updateRunStatus(this.runId, "paused", "scheduler");
      const openDecisions = this.store.listOpenDecisions(this.runId);
      if (!openDecisions.some((d) => d.triggerReason === "budget_exceeded")) {
        this.store.createHumanDecision({
          decisionId: `D-${randomUUID().replace(/-/g, "").slice(0, 8)}`,
          runId: this.runId,
          triggerReason: "budget_exceeded",
          targetType: "run",
          targetId: this.runId,
          title: `Budget limit reached ($${run.totalCostUsd.toFixed(2)})`,
          summary: `Accumulated cost $${run.totalCostUsd.toFixed(2)} reached configured limit $${this.profile.policy.budget_limit_usd.toFixed(2)}.`,
          options: ["raise_budget_and_resume", "stop_run"],
          evidence: {
            total_cost_usd: run.totalCostUsd,
            total_tokens: run.totalTokens,
            budget_limit_usd: this.profile.policy.budget_limit_usd,
          },
          actor: "scheduler",
        });
      }
    }
    return false;
  }

  async runSingleTurn(agentId: string): Promise<boolean> {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return false;
    }

    const run = this.store.getRun(this.runId);
    if (run.status !== "running") return false;
    if (!this.enforceBudgetGuard()) return false;

    let agent = this.store.getAgent(agentId);
    if (agent.state !== "Idle") return false;

    this.inFlight.add(agentId);
    const turnToken = this.tokens.issue({
      runId: this.runId,
      agentId: agent.agentId,
      role: agent.role,
      ttlSeconds: this.profile.policy.turn_timeout_seconds + 60,
    });
    this.activeTokens.add(turnToken);

    try {
      await this.semaphore.acquire();
      try {
        // Sync-Before-Wake
        const wtPath = agent.worktreePath ?? this.repoRoot;
        const latestRev = this.store.getLatestRevision(this.runId);
        const revId = latestRev?.revId ?? 0;
        const integrationSha = await this.runner.revParse(
          this.repoRoot,
          `refs/heads/${run.integrationBranch}`,
        );

        if (agent.worktreePath && agent.branchName) {
          const { syncedCleanly, conflictFiles } =
            await this.worktrees.syncWorktreeToIntegration(wtPath, integrationSha);
          if (syncedCleanly) {
            const headSha = await this.runner.revParse(wtPath, "HEAD");
            agent = this.store.updateAgentWorkspace(agentId, {
              worktreePath: agent.worktreePath,
              branchName: agent.branchName,
              currentRevId: revId,
              lastGreenSha: headSha,
              actor: "scheduler",
            });
          } else {
            this.store.recordEvent(this.runId, "SyncConflictDetected", "scheduler", {
              agentId,
              revId,
              payload: { conflict_files: [...conflictFiles] },
            });
          }
        }

        validateAgentTransition(agent.state, "Working");
        this.store.setAgentTurnState(agentId, {
          state: "Working",
          activeRunToken: turnToken,
          expectedVersion: agent.version,
          actor: "scheduler",
        });
        this.emitChange();

        const ctx = await this.assembler.assemble(agentId, turnToken);
        if (ctx.unreadMessages.length > 0) {
          this.store.markMessagesRead(
            this.runId,
            ctx.unreadMessages.map((m) => m.msgId),
            "scheduler",
          );
        }

        const { loadout, equippedMcps } = resolveLoadoutForAgent(
          this.profile,
          agentId,
          agent.role,
          agent.moduleId,
        );
        const resolvedMcps = this.extraMcpResolver
          ? this.extraMcpResolver(loadout.mcp_servers, this.profile.mcp_registry)
          : equippedMcps;
        const policy: SecurityPolicy = {
          worktreeRoot: wtPath,
          writeScope: agent.writeScope,
          readContracts: agent.readContracts,
          frozenPaths: defaultFrozenPathsForRole(agent.role),
          disableNativeSubagents: true,
          turnTimeoutSeconds: this.profile.policy.turn_timeout_seconds,
          extraMcpServers: resolvedMcps,
          enabledHostPlugins: loadout.enabled_plugins,
          disabledHostPlugins: loadout.disabled_plugins,
          requiredToolPrefixes: loadout.required_tool_prefixes,
          reasoningEffort: this.profile.models.role_reasoning_effort[agent.role] ?? null,
        };

        let turnTokens = 0;
        let turnCost = 0;
        let capturedSessionId: string | null = null;
        const observedTools: string[] = [];

        const timeoutMs = this.profile.policy.turn_timeout_seconds * 1000;
        let timedOut = false;

        const consumeTurn = async (): Promise<void> => {
          for await (const ev of this.adapter.startTurn(ctx, wtPath, this.mcpEndpoint, policy)) {
            if (timedOut) break;
            this.eventHistory.push([agentId, ev]);
            this.onLiveEvent?.(agentId, ev);
            if (ev.kind === "tool_call") {
              observedTools.push(String(ev.data.tool ?? ev.summary));
            }
            if (ev.kind === "usage") {
              turnTokens += ev.tokens;
              turnCost += ev.costUsd;
            }
            const sidVal = ev.data.native_session_id;
            if (typeof sidVal === "string" && sidVal.length > 0) {
              capturedSessionId = sidVal;
            }
          }
        };

        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            consumeTurn(),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => {
                timedOut = true;
                reject(new Error("TURN_TIMEOUT"));
              }, timeoutMs);
            }),
          ]);
        } catch (err) {
          if (timedOut || (err instanceof Error && err.message === "TURN_TIMEOUT")) {
            await this.adapter.cancel(turnToken);
            const current = this.store.getAgent(agentId);
            if (current.state === "Working") {
              validateAgentTransition(current.state, "Error");
              this.store.setAgentTurnState(agentId, {
                state: "Error",
                activeRunToken: null,
                actor: "scheduler",
              });
            }
            this.store.recordEvent(this.runId, "TurnTimeout", "scheduler", {
              agentId,
              payload: { timeout_seconds: this.profile.policy.turn_timeout_seconds },
            });
            return false;
          }
          throw err;
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }

        if (capturedSessionId && capturedSessionId !== agent.nativeSessionId) {
          this.store.updateAgentNativeSessionId(agentId, capturedSessionId, "scheduler");
        }

        if (turnTokens > 0 || turnCost > 0) {
          this.store.addRunUsage(this.runId, turnTokens, turnCost, "scheduler");
          this.enforceBudgetGuard();
        }

        // Mandatory tool-call evidence gate
        let current = this.store.getAgent(agentId);
        if (current.state === "Working" && policy.requiredToolPrefixes.length > 0) {
          const loweredObs = observedTools.map((t) => t.toLowerCase());
          const missing = policy.requiredToolPrefixes.filter(
            (req) => !loweredObs.some((obs) => obs.includes(req.toLowerCase())),
          );
          if (missing.length > 0) {
            const strikes = (this.missingToolStrikes.get(agentId) ?? 0) + 1;
            this.missingToolStrikes.set(agentId, strikes);
            this.store.recordEvent(this.runId, "RequiredToolMissing", "scheduler", {
              agentId,
              payload: { missing_prefixes: missing, observed_tools: observedTools, strike: strikes },
            });
            if (strikes >= 2) {
              validateAgentTransition(current.state, "Blocked_Human");
              this.store.setAgentTurnState(agentId, {
                state: "Blocked_Human",
                activeRunToken: null,
                actor: "scheduler",
              });
              this.store.createHumanDecision({
                decisionId: `D-TOOL-${randomUUID().replace(/-/g, "").slice(0, 6)}`,
                runId: this.runId,
                triggerReason: "scope_violation",
                targetType: "agent",
                targetId: agentId,
                title: `Agent ${agentId} skipped mandatory tool(s)`,
                summary: `Role loadout requires calling [${missing.join(", ")}], but observed tool calls were [${observedTools.join(", ") || "(none)"}].`,
                options: ["retry_with_guidance", "waive_tool_gate"],
                evidence: { missing_prefixes: missing, observed_tools: observedTools },
                actor: "scheduler",
              });
              this.emitChange();
              return false;
            }
            this.rewakeAfterTurn.add(agentId);
          } else {
            this.missingToolStrikes.delete(agentId);
          }
        }

        current = this.store.getAgent(agentId);
        if (current.state === "Working") {
          validateAgentTransition(current.state, "Idle");
          this.store.setAgentTurnState(agentId, {
            state: "Idle",
            activeRunToken: null,
            actor: "scheduler",
          });
        } else if (current.activeRunToken !== null) {
          this.store.setAgentTurnState(agentId, {
            state: current.state,
            activeRunToken: null,
            actor: "scheduler",
          });
        }
        this.emitChange();
        return true;
      } finally {
        this.semaphore.release();
      }
    } finally {
      this.activeTokens.delete(turnToken);
      this.tokens.revoke(turnToken);
      this.inFlight.delete(agentId);
      if (this.rewakeAfterTurn.has(agentId)) {
        this.rewakeAfterTurn.delete(agentId);
        if (!this.pendingWakes.includes(agentId)) {
          this.pendingWakes.push(agentId);
        }
      }
    }
  }

  async drainMergeQueue(): Promise<MergeOutcome[]> {
    if (!this.mergeGate) {
      this.mergeDirty = false;
      return [];
    }
    const outcomes: MergeOutcome[] = [];
    const effectiveCmd = this.bus.getDefaultVerificationCommand() ?? this.verificationCommand;
    while (true) {
      const outcome = await this.mergeGate.processNext(this.runId, {
        verificationCommand: effectiveCmd,
        timeoutSeconds: this.profile.policy.turn_timeout_seconds,
      });
      if (!outcome) break;
      outcomes.push(outcome);
      this.emitChange();
      if (outcome.status === "rejected" || outcome.status === "stale") {
        const ticket = this.store.getTicket(outcome.ticketId);
        this.enqueueWake(ticket.assigneeAgentId, `merge_${outcome.status}`);
      }
    }
    this.mergeDirty = false;
    return outcomes;
  }

  async runUntilIdle(maxCycles = 50): Promise<MergeOutcome[]> {
    const allMerges: MergeOutcome[] = [];
    for (let cycle = 0; cycle < maxCycles; cycle += 1) {
      if (this.mergeDirty) {
        allMerges.push(...(await this.drainMergeQueue()));
      }
      if (this.pendingWakes.length === 0) {
        if (!this.mergeDirty) break;
        continue;
      }
      const batch = [...this.pendingWakes];
      this.pendingWakes.length = 0;
      await Promise.all(batch.map((aid) => this.runSingleTurn(aid)));
      if (this.mergeDirty) {
        allMerges.push(...(await this.drainMergeQueue()));
      }
    }
    return allMerges;
  }

  checkStalledTickets(now = new Date()): string[] {
    const thresholdMs = this.profile.policy.turn_timeout_seconds * 2 * 1000;
    const tickets = this.store.listTickets(this.runId);
    const agents = new Map(this.store.listAgents(this.runId).map((a) => [a.agentId, a]));
    const stalled: string[] = [];

    for (const ticket of tickets) {
      if (ticket.state !== "In_Progress") continue;
      const updatedMs = Date.parse(ticket.updatedAt);
      if (Number.isNaN(updatedMs) || now.getTime() - updatedMs < thresholdMs) continue;

      const owner = agents.get(ticket.assigneeAgentId);
      if (!owner || owner.activeRunToken !== null) continue;
      const waits = this.store.listAgentActiveWaits(this.runId, owner.agentId);
      if (waits.length > 0) continue;

      stalled.push(ticket.ticketId);
      if (!this.stallAlertedTickets.has(ticket.ticketId)) {
        this.stallAlertedTickets.add(ticket.ticketId);
        this.store.recordEvent(this.runId, "StallAlerted", "scheduler", {
          agentId: owner.agentId,
          payload: { ticket_id: ticket.ticketId },
        });
        const architect = [...agents.values()].find((a) => a.role === "architect");
        if (architect) {
          this.enqueueWake(architect.agentId, `stall:${ticket.ticketId}`);
        }
      } else {
        this.store.createHumanDecision({
          decisionId: `D-${randomUUID().replace(/-/g, "").slice(0, 8)}`,
          runId: this.runId,
          triggerReason: "agent_escalated",
          targetType: "ticket",
          targetId: ticket.ticketId,
          title: `Stalled ticket ${ticket.ticketId}`,
          summary: `Ticket ${ticket.ticketId} remained stalled after watchdog reminder.`,
          options: ["wake_owner", "cancel_ticket"],
          evidence: { ticket_id: ticket.ticketId, owner: owner.agentId },
          actor: "scheduler",
        });
      }
    }
    return stalled;
  }
}
