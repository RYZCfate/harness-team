/** Single-process TeamOrchestrator managing runs, live events, dynamic spawning, and delivery. */

import fs from "node:fs";
import path from "node:path";

import type { AdapterRouter, HarnessAdapter } from "../adapters/index.js";
import type { CollaborationBus } from "../bus/index.js";
import {
  RecordNotFoundError,
  TeamProfileSchema,
  shortId,
  type AgentRecord,
  type EventRecord,
  type ExecutorSlot,
  type HumanDecisionRecord,
  type MessageRecord,
  type ModuleRecord,
  type NormalizedEvent,
  type RecoveryReport,
  type RevisionRecord,
  type RunRecord,
  type TeamProfile,
  type ThreadRecord,
  type TicketRecord,
} from "../domain/index.js";
import {
  CrashRecovery,
  GitRunner,
  RUNTIME_DIR_NAME,
  ScopeGuard,
  WorktreeManager,
  deliverToTargetBranch,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
  getRevisionDiff as gitGetRevisionDiff,
} from "../git-plane/index.js";
import type { McpCollaborationServer, McpHttpBridge, TurnTokenRegistry } from "../mcp/index.js";
import { renderWhiteboxTimelineMarkdown, type WakeupScheduler } from "../scheduler/index.js";
import { Database, RuntimeLock, StateRepository } from "../storage/index.js";
import type { ShadowVerifier } from "../verifier/index.js";
import { LayeredConfigStore } from "./config-store.js";
import { runQaAcceptanceGate } from "./qa-gate.js";
import { assembleRunSession, spawnCoreTeam } from "./session-builder.js";

export interface ThreadWithMessages extends ThreadRecord {
  readonly messages: readonly MessageRecord[];
}

export interface RunSnapshot {
  readonly run: RunRecord;
  readonly modules: readonly ModuleRecord[];
  readonly agents: readonly AgentRecord[];
  readonly tickets: readonly TicketRecord[];
  readonly threads: readonly ThreadWithMessages[];
  readonly openDecisions: readonly HumanDecisionRecord[];
  readonly revisions: readonly RevisionRecord[];
  readonly recentEvents: readonly EventRecord[];
  readonly timelineMarkdown: string;
}

export interface LiveUpdateEvent {
  readonly type: "snapshot" | "agent_event";
  readonly runId: string;
  readonly agentId?: string;
  readonly event?: NormalizedEvent;
  readonly snapshot?: RunSnapshot;
}

export type LiveSubscriber = (update: LiveUpdateEvent) => void;

export interface RunSession {
  readonly runId: string;
  readonly repoRoot: string;
  readonly profile: TeamProfile;
  readonly lock: RuntimeLock;
  readonly db: Database;
  readonly store: StateRepository;
  readonly runner: GitRunner;
  readonly worktrees: WorktreeManager;
  readonly scopeGuard: ScopeGuard;
  readonly verifier: ShadowVerifier;
  readonly bus: CollaborationBus;
  readonly tokens: TurnTokenRegistry;
  readonly mcpServer: McpCollaborationServer;
  readonly router: AdapterRouter;
  readonly scheduler: WakeupScheduler;
  readonly slotsById: Map<string, ExecutorSlot>;
  mcpBridge?: McpHttpBridge;
  closed: boolean;
}

export interface StartRunOptions {
  goal: string;
  repoRoot: string;
  verificationCommand?: readonly string[] | string;
  adapterOverride?: HarnessAdapter;
  autoDrain?: boolean;
  runInBackground?: boolean;
  startHttpMcp?: boolean;
}

export class TeamOrchestrator {
  readonly configStore: LayeredConfigStore;
  private readonly defaultVerificationCommand?: readonly string[] | string;
  private readonly sessions = new Map<string, RunSession>();
  private readonly subscribers = new Set<LiveSubscriber>();
  private latestRunId: string | null = null;

  constructor(options?: {
    configStore?: LayeredConfigStore;
    defaultVerificationCommand?: readonly string[] | string;
  }) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.defaultVerificationCommand = options?.defaultVerificationCommand;
  }

  getLatestRunId(): string | null {
    return this.latestRunId;
  }

  listRunIds(): string[] {
    return [...this.sessions.keys()];
  }

  getSession(runId?: string): RunSession {
    const id = runId ?? this.latestRunId;
    if (!id) throw new RecordNotFoundError("No active AI Team run found");
    const session = this.sessions.get(id);
    if (!session) throw new RecordNotFoundError(`Run session not found: ${id}`);
    return session;
  }

  subscribe(listener: LiveSubscriber): () => void {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  }

  private emitUpdate(update: LiveUpdateEvent): void {
    for (const sub of this.subscribers) {
      try {
        sub(update);
      } catch {
        // Never allow UI subscriber exceptions to disrupt engine control flow.
      }
    }
  }

  private emitSnapshot(runId: string): RunSnapshot {
    const snapshot = this.getSnapshot(runId);
    this.emitUpdate({ type: "snapshot", runId, snapshot });
    return snapshot;
  }

  async startRun(options: StartRunOptions): Promise<RunSnapshot> {
    const repoRoot = path.resolve(options.repoRoot);
    const runner = new GitRunner();
    await ensureRuntimeExcluded(repoRoot, runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repoRoot,
      "team/integration",
      runner,
    );

    const lock = new RuntimeLock(path.join(repoRoot, RUNTIME_DIR_NAME, "runtime.lock"));
    lock.acquire();

    const db = new Database(path.join(repoRoot, RUNTIME_DIR_NAME, "state.db"));
    try {
      db.connect();
      const store = new StateRepository(db);
      const { profile, slots, snapshotJson } = this.configStore.buildFrozenSnapshot(repoRoot);
      const runId = shortId("run");

      store.createRun({
        runId,
        goal: options.goal,
        repoRoot,
        sourceBranch,
        sourceHeadSha,
        profileSnapshot: snapshotJson,
        status: "running",
        actor: "human",
      });
      store.appendRevision({
        runId,
        gitSha: integrationSha,
        parentSha: null,
        contractEpoch: 1,
        summary: "Initial integration baseline",
        rationale: `Derived from ${sourceBranch} for goal: ${options.goal}`,
      });

      const session = await assembleRunSession({
        runId,
        repoRoot,
        profile,
        slots,
        lock,
        db,
        store,
        runner,
        verificationCommand: options.verificationCommand,
        defaultVerificationCommand: this.defaultVerificationCommand,
        adapterOverride: options.adapterOverride,
        startHttpMcp: options.startHttpMcp,
        recordDetectedVerify: true,
        onStateChange: () => {
          this.emitSnapshot(runId);
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId, agentId, event });
        },
      });
      this.sessions.set(runId, session);
      this.latestRunId = runId;

      await spawnCoreTeam(session, integrationSha, Boolean(options.adapterOverride));

      session.scheduler.enqueueWake("architect-1", "run_started");
      if (options.autoDrain) {
        await this.drainWithQaGate(session);
      } else if (options.runInBackground) {
        void this.drainWithQaGate(session)
          .then(() => {
            this.emitSnapshot(runId);
          })
          .catch((err) => {
            store.recordEvent(runId, "BackgroundRunError", "orchestrator", {
              payload: { error: err instanceof Error ? err.message : String(err) },
            });
          });
      }

      return this.emitSnapshot(runId);
    } catch (err) {
      db.close();
      lock.release();
      throw err;
    }
  }

  async drainWithQaGate(session: RunSession, maxQaCycles = 6): Promise<void> {
    return runQaAcceptanceGate(session, (rid) => this.emitSnapshot(rid), maxQaCycles);
  }

  getSnapshot(runId?: string): RunSnapshot {
    const session = this.getSession(runId);
    const { store } = session;
    const threads: ThreadWithMessages[] = store.listThreads(session.runId).map((th) => ({
      ...th,
      messages: store.listThreadMessages(th.threadId),
    }));
    return {
      run: store.getRun(session.runId),
      modules: store.listModules(session.runId),
      agents: store.listAgents(session.runId),
      tickets: store.listTickets(session.runId),
      threads,
      openDecisions: store.listOpenDecisions(session.runId),
      revisions: store.listRevisions(session.runId),
      recentEvents: store.listEvents(session.runId).slice(-80),
      timelineMarkdown: renderWhiteboxTimelineMarkdown(store, session.runId),
    };
  }

  async resolveDecision(input: {
    runId?: string;
    decisionId: string;
    chosenOption: string;
    humanGuidance?: string | null;
    autoDrain?: boolean;
  }): Promise<RunSnapshot> {
    const session = this.getSession(input.runId);
    await session.bus.resolveHumanDecision({
      decisionId: input.decisionId,
      chosenOption: input.chosenOption,
      humanGuidance: input.humanGuidance ?? null,
    });
    if (input.autoDrain ?? true) await this.drainWithQaGate(session);
    return this.emitSnapshot(session.runId);
  }

  async interjectHuman(input: {
    runId?: string;
    threadId: string;
    content: string;
    autoDrain?: boolean;
  }): Promise<RunSnapshot> {
    const session = this.getSession(input.runId);
    await session.bus.interjectHuman(input.threadId, input.content);
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Working") {
        await session.router.steerTurn(session.runId, ag.agentId, input.content).catch(() => false);
      }
    }
    if (input.autoDrain) await this.drainWithQaGate(session);
    return this.emitSnapshot(session.runId);
  }

  async pauseRun(runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "paused", "human");
    await session.scheduler.cancelAllActiveTurns();
    return this.emitSnapshot(session.runId);
  }

  async resumeRun(runId?: string, autoDrain = false): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "running", "human");
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Idle") session.scheduler.enqueueWake(ag.agentId, "run_resumed");
    }
    if (autoDrain) await this.drainWithQaGate(session);
    return this.emitSnapshot(session.runId);
  }

  async stopRun(runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "stopped", "human");
    await session.scheduler.cancelAllActiveTurns();
    return this.emitSnapshot(session.runId);
  }

  async getRevisionDiff(runId: string, revId: number): Promise<string> {
    const session = this.getSession(runId);
    const rev = session.store.getRevision(revId);
    return gitGetRevisionDiff(session.repoRoot, {
      gitSha: rev.gitSha,
      parentSha: rev.parentSha,
      runner: session.runner,
    });
  }

  /** Detect and recover an unfinished run in `<repo>/.ai_team/state.db` via 6-step CrashRecovery. */
  async resumeExistingRun(
    repoRoot: string,
    options?: { adapterOverride?: HarnessAdapter; verificationCommand?: readonly string[] | string },
  ): Promise<{ report: RecoveryReport; snapshot: RunSnapshot } | null> {
    const resolvedRoot = path.resolve(repoRoot);
    const dbPath = path.join(resolvedRoot, RUNTIME_DIR_NAME, "state.db");
    if (!fs.existsSync(dbPath)) return null;

    const lock = new RuntimeLock(path.join(resolvedRoot, RUNTIME_DIR_NAME, "runtime.lock"));
    lock.acquire();

    const db = new Database(dbPath);
    try {
      db.connect();
      const store = new StateRepository(db);
      const activeRun = store.findActiveRun(resolvedRoot);
      if (!activeRun) {
        db.close();
        lock.release();
        return null;
      }

      const runner = new GitRunner();
      const worktrees = new WorktreeManager(runner);
      const scopeGuard = new ScopeGuard(runner);
      const report = await new CrashRecovery({
        repoRoot: resolvedRoot,
        store,
        lock,
        worktrees,
        scopeGuard,
        runner,
      }).reconcile(activeRun.runId);

      let profile: TeamProfile;
      try {
        const parsedSnap = JSON.parse(activeRun.profileSnapshot) as { profile?: unknown };
        profile = TeamProfileSchema.parse(parsedSnap.profile ?? {});
      } catch {
        profile = this.configStore.loadProfile(resolvedRoot);
      }

      const session = await assembleRunSession({
        runId: activeRun.runId,
        repoRoot: resolvedRoot,
        profile,
        slots: this.configStore.loadGlobalConfig().slots,
        lock,
        db,
        store,
        runner,
        worktrees,
        scopeGuard,
        verificationCommand: options?.verificationCommand,
        defaultVerificationCommand: this.defaultVerificationCommand,
        adapterOverride: options?.adapterOverride,
        onStateChange: () => {
          this.emitSnapshot(activeRun.runId);
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId: activeRun.runId, agentId, event });
        },
      });
      this.sessions.set(activeRun.runId, session);
      this.latestRunId = activeRun.runId;

      return { report, snapshot: this.emitSnapshot(activeRun.runId) };
    } catch (err) {
      db.close();
      lock.release();
      throw err;
    }
  }

  async deliverToMain(runId?: string): Promise<{ deliveredSha: string; snapshot: RunSnapshot }> {
    const session = this.getSession(runId);
    const run = session.store.getRun(session.runId);
    const deliveredSha = await deliverToTargetBranch(session.repoRoot, {
      targetBranch: run.sourceBranch,
      integrationBranch: run.integrationBranch,
      runner: session.runner,
    });
    session.store.updateRunStatus(session.runId, "delivered", "human");
    return { deliveredSha, snapshot: this.emitSnapshot(session.runId) };
  }

  async closeRun(runId?: string): Promise<void> {
    const session = this.getSession(runId);
    if (session.closed) return;
    session.closed = true;
    await session.router.dispose();
    if (session.mcpBridge) await session.mcpBridge.stop();
    session.db.close();
    session.lock.release();
  }

  async closeAll(): Promise<void> {
    for (const id of [...this.sessions.keys()]) await this.closeRun(id);
  }
}
