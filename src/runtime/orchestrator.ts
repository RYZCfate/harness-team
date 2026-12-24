/** Single-process TeamOrchestrator managing runs, live events, dynamic spawning, and delivery. */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  AdapterRouter,
  MockAdapter,
  buildAdapterForSlot,
  parseDynamicSlotId,
  type HarnessAdapter,
} from "../adapters/index.js";
import { CollaborationBus } from "../bus/index.js";
import {
  HarnessCliSlotSchema,
  MockSlotSchema,
  RecordNotFoundError,
  TeamProfileSchema,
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
  MergeGate,
  RUNTIME_DIR_NAME,
  ScopeGuard,
  WorktreeManager,
  deliverToTargetBranch,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
  getRevisionDiff as gitGetRevisionDiff,
} from "../git-plane/index.js";
import { McpCollaborationServer, McpHttpBridge, TurnTokenRegistry } from "../mcp/index.js";
import { WakeupScheduler, renderWhiteboxTimelineMarkdown } from "../scheduler/index.js";
import { Database, RuntimeLock, StateRepository } from "../storage/index.js";
import { ShadowVerifier } from "../verifier/index.js";
import { LayeredConfigStore } from "./config-store.js";
import { resolveHostAndRegistryMcps } from "./host-inventory.js";
import { detectProjectVerificationCommand } from "./verify-detector.js";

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
    if (!id) {
      throw new RecordNotFoundError("No active AI Team run found");
    }
    const session = this.sessions.get(id);
    if (!session) {
      throw new RecordNotFoundError(`Run session not found: ${id}`);
    }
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

  private resolveSlotId(profile: TeamProfile, agentId: string, role: string): string {
    if (profile.models.agent_overrides[agentId]) {
      return profile.models.agent_overrides[agentId]!;
    }
    if (profile.models.role_overrides[role]) {
      return profile.models.role_overrides[role]!;
    }
    if (role === "developer" && profile.models.role_overrides.dev) {
      return profile.models.role_overrides.dev;
    }
    return profile.models.default_slot_id;
  }

  private materializeDynamicSlots(
    existingSlots: readonly ExecutorSlot[],
    referencedSlotIds: ReadonlySet<string>,
  ): Map<string, ExecutorSlot> {
    const byId = new Map<string, ExecutorSlot>(existingSlots.map((s) => [s.slot_id, s]));
    const dshBase = existingSlots.find(
      (s): s is Extract<ExecutorSlot, { kind: "harness_cli" }> =>
        s.kind === "harness_cli" && s.harness_type === "deepseek_harness",
    );
    const codexBase = existingSlots.find(
      (s): s is Extract<ExecutorSlot, { kind: "harness_cli" }> =>
        s.kind === "harness_cli" && s.harness_type === "codex_cli",
    );

    for (const sid of referencedSlotIds) {
      if (byId.has(sid)) continue;
      if (sid === "deepseek-harness-local") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "deepseek_harness",
            command: dshBase?.command ?? "dsh",
            model: dshBase?.model ?? "deepseek-reasoner",
            env_refs: dshBase?.env_refs ?? {},
          }),
        );
        continue;
      }
      if (sid === "codex-cli-local") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "codex_cli",
            command: codexBase?.command ?? "codex",
            model: codexBase?.model ?? "gpt-5.4",
            env_refs: codexBase?.env_refs ?? {},
          }),
        );
        continue;
      }
      const parsed = parseDynamicSlotId(sid);
      if (!parsed) continue;
      if (parsed.platform === "deepseek_harness") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "deepseek_harness",
            command: dshBase?.command ?? "dsh",
            provider: parsed.providerId,
            model: parsed.modelId,
            env_refs: dshBase?.env_refs ?? {},
          }),
        );
      } else if (parsed.platform === "codex_cli") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "codex_cli",
            command: codexBase?.command ?? "codex",
            provider: parsed.providerId,
            model: parsed.modelId,
            env_refs: codexBase?.env_refs ?? {},
          }),
        );
      } else if (parsed.platform === "openai_compatible") {
        const baseApi = byId.get(parsed.providerId);
        if (baseApi && baseApi.kind === "openai_compatible") {
          byId.set(sid, { ...baseApi, slot_id: sid, model: parsed.modelId });
        }
      }
    }
    if (!byId.has("default-mock")) {
      byId.set("default-mock", MockSlotSchema.parse({}));
    }
    return byId;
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

      const referencedSids = new Set<string>([
        profile.models.default_slot_id,
        ...Object.values(profile.models.role_overrides),
        ...Object.values(profile.models.agent_overrides),
      ]);
      for (const cr of profile.custom_roles) {
        if (cr.slot_id && cr.slot_id !== "inherit") referencedSids.add(cr.slot_id);
      }
      const slotsById = this.materializeDynamicSlots(slots, referencedSids);
      const usesExternal =
        !options.adapterOverride &&
        [...referencedSids].some((sid) => {
          const slot = slotsById.get(sid);
          return slot !== undefined && slot.kind !== "mock";
        });

      const runId = `run-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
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

      const worktrees = new WorktreeManager(runner);
      const scopeGuard = new ScopeGuard(runner);
      const verifier = new ShadowVerifier(worktrees);
      const tokens = new TurnTokenRegistry();
      const detectedVerify =
        !options.verificationCommand && !this.defaultVerificationCommand
          ? detectProjectVerificationCommand(repoRoot)
          : null;
      const verifyCmd: readonly string[] | string =
        options.verificationCommand ??
        this.defaultVerificationCommand ??
        detectedVerify?.command ?? [process.execPath, "-e", "process.exit(0)"];
      if (detectedVerify) {
        store.recordEvent(runId, "VerificationCommandDetected", "orchestrator", {
          payload: {
            command: [...detectedVerify.command],
            detected_from: detectedVerify.detectedFrom,
          },
        });
      }

      const bus = new CollaborationBus({
        repoRoot,
        runId,
        store,
        profile,
        worktrees,
        scopeGuard,
        verifier,
        runner,
        defaultVerificationCommand: verifyCmd,
      });
      const mcpServer = new McpCollaborationServer({ bus, tokens });

      let mcpBridge: McpHttpBridge | undefined;
      let mcpEndpoint = "in-process://mcp";
      if (usesExternal || options.startHttpMcp) {
        mcpBridge = new McpHttpBridge(mcpServer, 0);
        mcpEndpoint = await mcpBridge.start();
      }

      const adaptersBySlot = new Map<string, HarnessAdapter>();
      if (options.adapterOverride) {
        adaptersBySlot.set("default-override", options.adapterOverride);
      } else {
        for (const [sid, slot] of slotsById.entries()) {
          adaptersBySlot.set(sid, buildAdapterForSlot(slot, mcpServer));
        }
      }
      const defaultSlotKey = options.adapterOverride
        ? "default-override"
        : profile.models.default_slot_id;
      const agentSlotMap = new Map<string, string>();
      const router = new AdapterRouter({
        adaptersBySlot,
        agentSlotMap,
        defaultSlotId: defaultSlotKey,
      });

      const mergeGate = new MergeGate({ repoRoot, store, verifier, worktrees, runner });
      const scheduler = new WakeupScheduler({
        repoRoot,
        runId,
        store,
        profile,
        bus,
        tokens,
        adapter: router,
        worktrees,
        mergeGate,
        verificationCommand: verifyCmd,
        mcpEndpoint,
        runner,
        extraMcpResolver: (ids, reg) => resolveHostAndRegistryMcps(ids, reg, { repoRoot }),
        onStateChange: () => {
          const snap = this.getSnapshot(runId);
          this.emitUpdate({ type: "snapshot", runId, snapshot: snap });
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId, agentId, event });
        },
      });

      const session: RunSession = {
        runId,
        repoRoot,
        profile,
        lock,
        db,
        store,
        runner,
        worktrees,
        scopeGuard,
        verifier,
        bus,
        tokens,
        mcpServer,
        router,
        scheduler,
        slotsById,
        mcpBridge,
        closed: false,
      };
      this.sessions.set(runId, session);
      this.latestRunId = runId;

      // Spawn core team (architect + optional qa + optional reviewer + custom non-dev roles).
      const isolationMode = profile.policy.isolation_mode;
      const spawnAgent = async (input: {
        agentId: string;
        role: AgentRecord["role"];
        moduleId?: string | null;
        writeScope: readonly string[];
        readContracts?: readonly string[];
        hideTests: boolean;
        slotOverride?: string | null;
      }): Promise<AgentRecord> => {
        const { worktreePath, branchName } = await worktrees.createAgentWorktree(repoRoot, {
          agentId: input.agentId,
          integrationSha,
          writeScope: input.writeScope,
          contractPaths: input.readContracts ?? [],
          isolationMode,
          hideTests: input.hideTests,
        });
        const slotId = options.adapterOverride
          ? "default-override"
          : (input.slotOverride ?? this.resolveSlotId(profile, input.agentId, input.role));
        router.registerAgentSlot(input.agentId, slotId);
        return store.createAgent({
          agentId: input.agentId,
          runId,
          role: input.role,
          moduleId: input.moduleId ?? null,
          slotId,
          worktreePath,
          branchName,
          currentRevId: 1,
          lastGreenSha: integrationSha,
          writeScope: input.writeScope,
          readContracts: input.readContracts ?? [],
        });
      };

      for (let i = 1; i <= profile.roles.architect; i += 1) {
        await spawnAgent({
          agentId: `architect-${i}`,
          role: "architect",
          writeScope: ["contracts/**", "docs/**"],
          hideTests: false,
        });
      }
      for (let i = 1; i <= profile.roles.qa; i += 1) {
        await spawnAgent({
          agentId: `qa-${i}`,
          role: "qa",
          writeScope: ["tests/**"],
          hideTests: false,
        });
      }
      for (let i = 1; i <= profile.roles.reviewer; i += 1) {
        await spawnAgent({
          agentId: `reviewer-${i}`,
          role: "reviewer",
          writeScope: [],
          hideTests: false,
        });
      }
      for (const cr of profile.custom_roles) {
        const mappedRole: AgentRecord["role"] =
          cr.stage === "develop" ? "developer" : cr.stage === "verify" ? "qa" : "reviewer";
        for (let i = 1; i <= cr.count; i += 1) {
          await spawnAgent({
            agentId: `${cr.role_id}-${i}`,
            role: mappedRole,
            moduleId: cr.stage === "develop" ? cr.role_id : null,
            writeScope: cr.write_scope,
            hideTests: cr.stage === "develop" ? profile.policy.hide_tests_from_devs : false,
            slotOverride: cr.slot_id && cr.slot_id !== "inherit" ? cr.slot_id : null,
          });
        }
      }

      // Dynamic module materializer invoked when architect's propose_plan is approved!
      bus.setPlanApprovedCallback(async (initialTickets) => {
        const modules = store.listModules(runId);
        const existingAgents = new Set(store.listAgents(runId).map((a) => a.agentId));
        const latestSha = await runner.revParse(
          repoRoot,
          `refs/heads/${store.getRun(runId).integrationBranch}`,
        );
        const spawned: string[] = [];

        for (const mod of modules) {
          const count = profile.roles.module_overrides[mod.moduleId] ?? profile.roles.dev_per_module;
          for (let i = 1; i <= count; i += 1) {
            const devId = `dev-${mod.moduleId}-${i}`;
            if (existingAgents.has(devId)) continue;
            await spawnAgent({
              agentId: devId,
              role: "developer",
              moduleId: mod.moduleId,
              writeScope: mod.writeScope,
              readContracts: mod.contractPaths,
              hideTests: profile.policy.hide_tests_from_devs,
            });
            existingAgents.add(devId);
            spawned.push(devId);
          }
        }

        // Materialize initial tickets proposed in the approved plan.
        const latestRev = store.getLatestRevision(runId)?.revId ?? 1;
        const epoch = store.getRun(runId).contractEpoch;
        for (const rawT of initialTickets) {
          const modId = typeof rawT.module_id === "string" ? rawT.module_id : null;
          const assignee =
            typeof rawT.to_agent === "string"
              ? rawT.to_agent
              : modId
                ? `dev-${modId}-1`
                : spawned[0];
          if (!assignee || !existingAgents.has(assignee)) continue;
          const tid = `T-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
          store.createTicket({
            ticketId: tid,
            runId,
            kind: "feature",
            title: String(rawT.title ?? `Implement ${modId ?? "task"}`),
            objective: String(rawT.objective ?? rawT.title ?? "Implement assigned module"),
            moduleId: modId,
            creatorAgentId: "architect-1",
            assigneeAgentId: assignee,
            basedOnRevId: latestRev,
            basedOnSha: latestSha,
            contractEpoch: epoch,
            state: "In_Progress",
            actor: "architect-1",
          });
          scheduler.enqueueWake(assignee, `plan_ticket:${tid}`);
        }
        this.emitUpdate({ type: "snapshot", runId, snapshot: this.getSnapshot(runId) });
        return spawned;
      });

      scheduler.enqueueWake("architect-1", "run_started");
      if (options.autoDrain) {
        await this.drainWithQaGate(session);
      } else if (options.runInBackground) {
        void this.drainWithQaGate(session)
          .then(() => {
            this.emitUpdate({ type: "snapshot", runId, snapshot: this.getSnapshot(runId) });
          })
          .catch((err) => {
            store.recordEvent(runId, "BackgroundRunError", "orchestrator", {
              payload: { error: err instanceof Error ? err.message : String(err) },
            });
          });
      }

      const snap = this.getSnapshot(runId);
      this.emitUpdate({ type: "snapshot", runId, snapshot: snap });
      return snap;
    } catch (err) {
      db.close();
      lock.release();
      throw err;
    }
  }

  /**
   * Drain scheduled turns & merges, then automatically trigger post-merge QA acceptance
   * whenever all feature/bug tickets have merged and configured QA/verify agents haven't
   * signed off on the latest revision yet.
   */
  async drainWithQaGate(session: RunSession, maxQaCycles = 6): Promise<void> {
    for (let cycle = 0; cycle < maxQaCycles; cycle += 1) {
      await session.scheduler.runUntilIdle();
      const run = session.store.getRun(session.runId);
      if (run.status !== "running") return;
      if (session.store.listOpenDecisions(session.runId).length > 0) return;

      const tickets = session.store.listTickets(session.runId);
      if (tickets.length === 0) return;

      const workTickets = tickets.filter((t) => t.kind === "feature" || t.kind === "bug");
      const allWorkTerminal =
        workTickets.length > 0 &&
        workTickets.every(
          (t) => t.state === "Merged" || t.state === "Auto_Closed_Stale" || t.state === "Cancelled",
        );
      if (!allWorkTerminal || !workTickets.some((t) => t.state === "Merged")) {
        return;
      }

      const qaAgents = session.store.listAgents(session.runId).filter((a) => a.role === "qa");
      if (qaAgents.length === 0) {
        session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
        this.emitUpdate({
          type: "snapshot",
          runId: session.runId,
          snapshot: this.getSnapshot(session.runId),
        });
        return;
      }

      const latestRev = session.store.getLatestRevision(session.runId);
      const latestRevId = latestRev?.revId ?? 1;
      const latestSha =
        latestRev?.gitSha ??
        (await session.runner.revParse(
          session.repoRoot,
          `refs/heads/${run.integrationBranch}`,
        ));

      const signedOffOnLatest = new Set<string>(
        session.store
          .listEvents(session.runId)
          .filter((e) => e.eventType === "QaSignedOff" && e.revId === latestRevId && e.agentId)
          .map((e) => e.agentId!),
      );

      const pendingQa = qaAgents.filter((a) => !signedOffOnLatest.has(a.agentId));
      if (pendingQa.length === 0) {
        session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
        this.emitUpdate({
          type: "snapshot",
          runId: session.runId,
          snapshot: this.getSnapshot(session.runId),
        });
        return;
      }

      // Automatically dispatch QA acceptance ticket(s) for latest integrated revision.
      let dispatchedAny = false;
      for (const qa of pendingQa) {
        const existingOpen = tickets.find(
          (t) =>
            t.kind === "review" &&
            t.assigneeAgentId === qa.agentId &&
            t.basedOnRevId === latestRevId &&
            t.state !== "Merged" &&
            t.state !== "Cancelled",
        );
        if (!existingOpen) {
          const tid = `QA-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
          const revisionsSummary = session.store
            .listRevisions(session.runId)
            .slice(1)
            .map((r) => `v${r.revId} (${r.sourceAgentId ?? "dev"}): ${r.summary}`)
            .join("; ");
          session.store.createTicket({
            ticketId: tid,
            runId: session.runId,
            kind: "review",
            title: `QA 集成回归验收 (v${latestRevId})`,
            objective: `Verify integrated build at v${latestRevId} (${revisionsSummary || "latest merges"}). Run real tests/MCP tools; call report_bug for any defect, or call signoff_qa(ticket_id="${tid}", passed=true, summary=...) once clean.`,
            creatorAgentId: "system",
            assigneeAgentId: qa.agentId,
            basedOnRevId: latestRevId,
            basedOnSha: latestSha,
            contractEpoch: run.contractEpoch,
            state: "In_Progress",
            actor: "orchestrator",
          });
          const threadId = `TH-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
          session.store.createThread({
            threadId,
            runId: session.runId,
            kind: "review",
            topic: `QA Acceptance v${latestRevId} (${tid})`,
            relatedTicketId: tid,
            maxRounds: session.profile.policy.max_debate_rounds,
            actor: "orchestrator",
          });
          session.store.appendMessage({
            threadId,
            runId: session.runId,
            senderId: "system",
            recipientId: qa.agentId,
            kind: "system",
            stance: "neutral",
            content: `[${tid}] All development tickets merged through v${latestRevId}. Please run acceptance verification and call signoff_qa or report_bug.`,
            basedOnRevId: latestRevId,
          });
          session.scheduler.enqueueWake(qa.agentId, `qa_acceptance:${tid}`);
          dispatchedAny = true;
        }
      }
      this.emitUpdate({
        type: "snapshot",
        runId: session.runId,
        snapshot: this.getSnapshot(session.runId),
      });
      if (!dispatchedAny) {
        return;
      }
    }
  }

  getSnapshot(runId?: string): RunSnapshot {
    const session = this.getSession(runId);
    const { store } = session;
    const run = store.getRun(session.runId);
    const modules = store.listModules(session.runId);
    const agents = store.listAgents(session.runId);
    const tickets = store.listTickets(session.runId);
    const rawThreads = store.listThreads(session.runId);
    const threads: ThreadWithMessages[] = rawThreads.map((th) => ({
      ...th,
      messages: store.listThreadMessages(th.threadId),
    }));
    const openDecisions = store.listOpenDecisions(session.runId);
    const revisions = store.listRevisions(session.runId);
    const recentEvents = store.listEvents(session.runId).slice(-80);
    const timelineMarkdown = renderWhiteboxTimelineMarkdown(store, session.runId);

    return {
      run,
      modules,
      agents,
      tickets,
      threads,
      openDecisions,
      revisions,
      recentEvents,
      timelineMarkdown,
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
    if (input.autoDrain ?? true) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }

  async interjectHuman(input: {
    runId?: string;
    threadId: string;
    content: string;
    autoDrain?: boolean;
  }): Promise<RunSnapshot> {
    const session = this.getSession(input.runId);
    await session.bus.interjectHuman(input.threadId, input.content);
    // Live-steer any currently Working Codex app-server agents immediately mid-turn
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Working") {
        await session.router.steerTurn(session.runId, ag.agentId, input.content).catch(() => false);
      }
    }
    if (input.autoDrain) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }

  async pauseRun(runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "paused", "human");
    await session.scheduler.cancelAllActiveTurns();
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }

  async resumeRun(runId?: string, autoDrain = false): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "running", "human");
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Idle") {
        session.scheduler.enqueueWake(ag.agentId, "run_resumed");
      }
    }
    if (autoDrain) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }

  async stopRun(runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "stopped", "human");
    await session.scheduler.cancelAllActiveTurns();
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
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
      const recovery = new CrashRecovery({
        repoRoot: resolvedRoot,
        store,
        lock,
        worktrees,
        scopeGuard,
        runner,
      });
      const report = await recovery.reconcile(activeRun.runId);

      let profile: TeamProfile;
      try {
        const parsedSnap = JSON.parse(activeRun.profileSnapshot) as { profile?: unknown };
        profile = TeamProfileSchema.parse(parsedSnap.profile ?? {});
      } catch {
        profile = this.configStore.loadProfile(resolvedRoot);
      }

      const slots = this.configStore.loadGlobalConfig().slots;
      const referencedSids = new Set<string>([
        profile.models.default_slot_id,
        ...Object.values(profile.models.role_overrides),
        ...Object.values(profile.models.agent_overrides),
      ]);
      const slotsById = this.materializeDynamicSlots(slots, referencedSids);
      const verifier = new ShadowVerifier(worktrees);
      const tokens = new TurnTokenRegistry();
      const detectedVerify =
        !options?.verificationCommand && !this.defaultVerificationCommand
          ? detectProjectVerificationCommand(resolvedRoot)
          : null;
      const verifyCmd: readonly string[] | string =
        options?.verificationCommand ??
        this.defaultVerificationCommand ??
        detectedVerify?.command ?? [process.execPath, "-e", "process.exit(0)"];

      const bus = new CollaborationBus({
        repoRoot: resolvedRoot,
        runId: activeRun.runId,
        store,
        profile,
        worktrees,
        scopeGuard,
        verifier,
        runner,
        defaultVerificationCommand: verifyCmd,
      });
      const mcpServer = new McpCollaborationServer({ bus, tokens });
      const adaptersBySlot = new Map<string, HarnessAdapter>();
      if (options?.adapterOverride) {
        adaptersBySlot.set("default-override", options.adapterOverride);
      } else {
        for (const [sid, slot] of slotsById.entries()) {
          adaptersBySlot.set(sid, buildAdapterForSlot(slot, mcpServer));
        }
      }
      const agentSlotMap = new Map<string, string>(
        store
          .listAgents(activeRun.runId)
          .map((a) => [a.agentId, options?.adapterOverride ? "default-override" : a.slotId]),
      );
      const router = new AdapterRouter({
        adaptersBySlot,
        agentSlotMap,
        defaultSlotId: options?.adapterOverride
          ? "default-override"
          : profile.models.default_slot_id,
      });
      const mergeGate = new MergeGate({
        repoRoot: resolvedRoot,
        store,
        verifier,
        worktrees,
        runner,
      });
      const scheduler = new WakeupScheduler({
        repoRoot: resolvedRoot,
        runId: activeRun.runId,
        store,
        profile,
        bus,
        tokens,
        adapter: router,
        worktrees,
        mergeGate,
        verificationCommand: verifyCmd,
        mcpEndpoint: "in-process://mcp",
        runner,
        extraMcpResolver: (ids, reg) =>
          resolveHostAndRegistryMcps(ids, reg, { repoRoot: resolvedRoot }),
        onStateChange: () => {
          const snap = this.getSnapshot(activeRun.runId);
          this.emitUpdate({ type: "snapshot", runId: activeRun.runId, snapshot: snap });
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId: activeRun.runId, agentId, event });
        },
      });

      const session: RunSession = {
        runId: activeRun.runId,
        repoRoot: resolvedRoot,
        profile,
        lock,
        db,
        store,
        runner,
        worktrees,
        scopeGuard,
        verifier,
        bus,
        tokens,
        mcpServer,
        router,
        scheduler,
        slotsById,
        closed: false,
      };
      this.sessions.set(activeRun.runId, session);
      this.latestRunId = activeRun.runId;

      const snapshot = this.getSnapshot(activeRun.runId);
      this.emitUpdate({ type: "snapshot", runId: activeRun.runId, snapshot });
      return { report, snapshot };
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
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return { deliveredSha, snapshot: snap };
  }

  async closeRun(runId?: string): Promise<void> {
    const session = this.getSession(runId);
    if (session.closed) return;
    session.closed = true;
    await session.router.dispose();
    if (session.mcpBridge) {
      await session.mcpBridge.stop();
    }
    session.db.close();
    session.lock.release();
  }

  async closeAll(): Promise<void> {
    for (const id of [...this.sessions.keys()]) {
      await this.closeRun(id);
    }
  }
}

export { MockAdapter };
