/** Event-driven WakeupScheduler with Sync-Before-Wake, concurrency, timeout, tool & budget guards. */

import path from "node:path";

import type { HarnessAdapter } from "../adapters/index.js";
import {
  CollaborationBus,
  isBudgetExceeded,
  validateAgentTransition,
} from "../bus/index.js";
import {
  defaultFrozenPathsForRole,
  resolveLoadoutForAgent,
  shortId,
  type AgentRecord,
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
import { AsyncSemaphore, streamAdapterTurnWithTimeout } from "./turn-executor.js";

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
  private readonly tokenByAgent = new Map<string, string>();
  private readonly rewakeAfterTurn = new Set<string>();
  private mergeDirty = false;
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

  private emitChange(): void {
    this.onStateChange?.();
  }

  enqueueWake(agentId: string, _reason = ""): void {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return;
    }
    if (!this.pendingWakes.includes(agentId)) this.pendingWakes.push(agentId);
  }

  requestMergeDrain(): void {
    this.mergeDirty = true;
  }

  async cancelAllActiveTurns(): Promise<void> {
    this.pendingWakes.length = 0;
    this.rewakeAfterTurn.clear();
    await Promise.all([...this.activeTokens].map((tok) => this.adapter.cancel(tok)));
  }

  /** Cancel a single agent's active turn (invoking native Codex `turn/interrupt` or DSH cancel) and drop queued wakes. */
  async cancelAgentTurn(agentId: string): Promise<boolean> {
    for (let i = this.pendingWakes.length - 1; i >= 0; i -= 1) {
      if (this.pendingWakes[i] === agentId) this.pendingWakes.splice(i, 1);
    }
    this.rewakeAfterTurn.delete(agentId);
    const tok = this.tokenByAgent.get(agentId);
    if (!tok) return false;
    await this.adapter.cancel(tok);
    return true;
  }

  private enforceBudgetGuard(): boolean {
    const run = this.store.getRun(this.runId);
    if (!isBudgetExceeded(run.totalCostUsd, this.profile.policy.budget_limit_usd)) return true;
    if (run.status !== "paused") {
      this.store.updateRunStatus(this.runId, "paused", "scheduler");
      if (!this.store.listOpenDecisions(this.runId).some((d) => d.triggerReason === "budget_exceeded")) {
        this.store.createHumanDecision({
          decisionId: shortId("D"),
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

  private async syncWorktreeBeforeWake(
    agent: AgentRecord,
    integrationBranch: string,
  ): Promise<{ agent: AgentRecord; wtPath: string; revId: number; integrationSha: string }> {
    const wtPath = agent.worktreePath ?? this.repoRoot;
    const revId = this.store.getLatestRevision(this.runId)?.revId ?? 0;
    const integrationSha = await this.runner.revParse(
      this.repoRoot,
      `refs/heads/${integrationBranch}`,
    );

    if (agent.worktreePath && agent.branchName) {
      const { syncedCleanly, conflictFiles } = await this.worktrees.syncWorktreeToIntegration(
        wtPath,
        integrationSha,
      );
      if (syncedCleanly) {
        const headSha = await this.runner.revParse(wtPath, "HEAD");
        agent = this.store.updateAgentWorkspace(agent.agentId, {
          worktreePath: agent.worktreePath,
          branchName: agent.branchName,
          currentRevId: revId,
          lastGreenSha: headSha,
          actor: "scheduler",
        });
      } else {
        this.store.recordEvent(this.runId, "SyncConflictDetected", "scheduler", {
          agentId: agent.agentId,
          revId,
          payload: { conflict_files: [...conflictFiles] },
        });
      }
    }
    return { agent, wtPath, revId, integrationSha };
  }

  private enforceRequiredToolGate(
    agentId: string,
    requiredPrefixes: readonly string[],
    observedTools: readonly string[],
  ): boolean {
    const current = this.store.getAgent(agentId);
    if (current.state !== "Working" || requiredPrefixes.length === 0) return true;

    const loweredObs = observedTools.map((t) => t.toLowerCase());
    const missing = requiredPrefixes.filter(
      (req) => !loweredObs.some((obs) => obs.includes(req.toLowerCase())),
    );
    if (missing.length === 0) {
      this.missingToolStrikes.delete(agentId);
      return true;
    }

    const strikes = (this.missingToolStrikes.get(agentId) ?? 0) + 1;
    this.missingToolStrikes.set(agentId, strikes);
    this.store.recordEvent(this.runId, "RequiredToolMissing", "scheduler", {
      agentId,
      payload: { missing_prefixes: missing, observed_tools: [...observedTools], strike: strikes },
    });
    if (strikes >= 2) {
      validateAgentTransition(current.state, "Blocked_Human");
      this.store.setAgentTurnState(agentId, {
        state: "Blocked_Human",
        activeRunToken: null,
        actor: "scheduler",
      });
      this.store.createHumanDecision({
        decisionId: shortId("D-TOOL", 6),
        runId: this.runId,
        triggerReason: "scope_violation",
        targetType: "agent",
        targetId: agentId,
        title: `Agent ${agentId} skipped mandatory tool(s)`,
        summary: `Role loadout requires calling [${missing.join(", ")}], but observed tool calls were [${observedTools.join(", ") || "(none)"}].`,
        options: ["retry_with_guidance", "waive_tool_gate"],
        evidence: { missing_prefixes: missing, observed_tools: [...observedTools] },
        actor: "scheduler",
      });
      this.emitChange();
      return false;
    }
    this.rewakeAfterTurn.add(agentId);
    return true;
  }

  async runSingleTurn(agentId: string): Promise<boolean> {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return false;
    }

    const run = this.store.getRun(this.runId);
    if (run.status !== "running" || !this.enforceBudgetGuard()) return false;

    const initialAgent = this.store.getAgent(agentId);
    if (initialAgent.state !== "Idle") return false;

    this.inFlight.add(agentId);
    // Stable session-scoped token per agent keeps MCP headers identical across wakeups (prevents KV-cache busting).
    const turnToken = this.tokens.issueOrReuseForAgent({
      runId: this.runId,
      agentId: initialAgent.agentId,
      role: initialAgent.role,
      ttlSeconds: Math.max(1800, this.profile.policy.turn_timeout_seconds + 300),
    });
    this.activeTokens.add(turnToken);
    this.tokenByAgent.set(agentId, turnToken);

    try {
      await this.semaphore.acquire();
      try {
        const { agent, wtPath, revId, integrationSha } = await this.syncWorktreeBeforeWake(
          initialAgent,
          run.integrationBranch,
        );

        validateAgentTransition(agent.state, "Working");
        this.store.setAgentTurnState(agentId, {
          state: "Working",
          activeRunToken: turnToken,
          expectedVersion: agent.version,
          actor: "scheduler",
        });
        this.emitChange();

        const resolvedLoadout = resolveLoadoutForAgent(
          this.profile,
          agentId,
          agent.role,
          agent.moduleId,
        );
        const ctx = await this.assembler.assemble(agentId, turnToken, {
          revId,
          integrationSha,
          resolvedLoadout,
        });
        if (ctx.unreadMessages.length > 0) {
          this.store.markMessagesRead(
            this.runId,
            ctx.unreadMessages.map((m) => m.msgId),
            "scheduler",
          );
        }

        const { loadout, equippedMcps } = resolvedLoadout;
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
          reasoningEffort:
            this.profile.models.role_reasoning_effort[agent.role] ??
            (agent.role === "developer" ? this.profile.models.role_reasoning_effort["dev"] : undefined) ??
            null,
        };

        const outcome = await streamAdapterTurnWithTimeout({
          adapter: this.adapter,
          ctx,
          wtPath,
          mcpEndpoint: this.mcpEndpoint,
          policy,
          timeoutMs: this.profile.policy.turn_timeout_seconds * 1000,
          onLiveEvent: this.onLiveEvent,
        });

        if (outcome.timedOut) {
          await this.adapter.cancel(turnToken);
          const cur = this.store.getAgent(agentId);
          if (cur.state === "Working") {
            validateAgentTransition(cur.state, "Error");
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

        if (outcome.capturedSessionId && outcome.capturedSessionId !== agent.nativeSessionId) {
          this.store.updateAgentNativeSessionId(agentId, outcome.capturedSessionId, "scheduler");
        }
        if (outcome.turnTokens > 0 || outcome.turnCost > 0) {
          this.store.addRunUsage(this.runId, outcome.turnTokens, outcome.turnCost, "scheduler");
          this.enforceBudgetGuard();
        }
        if (!this.enforceRequiredToolGate(agentId, policy.requiredToolPrefixes, outcome.observedTools)) {
          return false;
        }

        const current = this.store.getAgent(agentId);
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
      if (this.tokenByAgent.get(agentId) === turnToken) {
        this.tokenByAgent.delete(agentId);
      }
      this.inFlight.delete(agentId);
      if (this.rewakeAfterTurn.has(agentId)) {
        this.rewakeAfterTurn.delete(agentId);
        if (!this.pendingWakes.includes(agentId)) this.pendingWakes.push(agentId);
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
      if (outcome.status === "merged" && typeof outcome.revId === "number") {
        const ticket = this.store.getTicket(outcome.ticketId);
        this.bus.postProgressFeed({
          senderId: "system",
          recipientId: "human",
          kind: "system",
          stance: "agree",
          content: `[已合入 v${outcome.revId}] ${ticket.assigneeAgentId} 的任务 ${ticket.ticketId}（${ticket.title}）已通过隐藏验证并合入集成分支。`,
          basedOnRevId: outcome.revId,
          commitSha: outcome.mergedSha,
          relatedTicketId: ticket.ticketId,
        });
      }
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
      if (this.mergeDirty) allMerges.push(...(await this.drainMergeQueue()));
      if (this.pendingWakes.length === 0) {
        if (!this.mergeDirty) break;
        continue;
      }
      const batch = [...this.pendingWakes];
      this.pendingWakes.length = 0;
      await Promise.all(batch.map((aid) => this.runSingleTurn(aid)));
      if (this.mergeDirty) allMerges.push(...(await this.drainMergeQueue()));
    }
    return allMerges;
  }

  checkStalledTickets(now = new Date()): string[] {
    const thresholdMs = this.profile.policy.turn_timeout_seconds * 2 * 1000;
    const agents = new Map(this.store.listAgents(this.runId).map((a) => [a.agentId, a]));
    const stalled: string[] = [];

    for (const ticket of this.store.listTickets(this.runId)) {
      if (ticket.state !== "In_Progress") continue;
      const updatedMs = Date.parse(ticket.updatedAt);
      if (Number.isNaN(updatedMs) || now.getTime() - updatedMs < thresholdMs) continue;

      const owner = agents.get(ticket.assigneeAgentId);
      if (!owner || owner.activeRunToken !== null) continue;
      if (this.store.listAgentActiveWaits(this.runId, owner.agentId).length > 0) continue;

      stalled.push(ticket.ticketId);
      if (!this.stallAlertedTickets.has(ticket.ticketId)) {
        this.stallAlertedTickets.add(ticket.ticketId);
        this.store.recordEvent(this.runId, "StallAlerted", "scheduler", {
          agentId: owner.agentId,
          payload: { ticket_id: ticket.ticketId },
        });
        const architect = [...agents.values()].find((a) => a.role === "architect");
        if (architect) this.enqueueWake(architect.agentId, `stall:${ticket.ticketId}`);
      } else {
        this.store.createHumanDecision({
          decisionId: shortId("D"),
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
