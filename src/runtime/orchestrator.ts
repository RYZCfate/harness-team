/** Single-process TeamOrchestrator managing runs, live events, dynamic spawning, and delivery. */

import fs from "node:fs";
import path from "node:path";

import type { AdapterRouter, HarnessAdapter } from "../adapters/index.js";
import type { CollaborationBus } from "../bus/index.js";
import {
  RecordNotFoundError,
  RoleLoadoutSchema,
  TeamProfileSchema,
  resolveLoadoutForAgent,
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
  type RoleLoadoutConfig,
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
  getIntegrationSummaryDiff,
  getRevisionDiff as gitGetRevisionDiff,
  type IntegrationSummaryDiff,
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

export interface VerificationInfo {
  readonly configured: boolean;
  readonly command: string | null;
  readonly detectedFrom: string | null;
}

export interface AgentActivityEntry {
  readonly summary: string;
  readonly updatedAt: string;
}

export interface AgentUsageSummary {
  readonly totalTokens: number;
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly outputTokens: number;
  readonly cacheHitRate: number;
  readonly costUsd: number;
}

export interface AgentInspectInfo {
  readonly slotId: string;
  readonly reasoningEffort: string | null;
  readonly nativeSessionId: string | null;
  readonly worktreePath: string | null;
  readonly branchName: string | null;
  readonly equippedSkills: readonly string[];
  readonly equippedMcps: readonly string[];
  readonly enabledPlugins: readonly string[];
  readonly customInstructions: string;
  readonly recentActions: readonly AgentActivityEntry[];
  readonly usage: AgentUsageSummary;
}

export interface RunUsageStats {
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly outputTokens: number;
  readonly cacheHitRate: number;
  readonly budgetLimitUsd: number;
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
  readonly verification?: VerificationInfo;
  readonly agentActivity?: Readonly<Record<string, AgentActivityEntry>>;
  readonly agentInspect?: Readonly<Record<string, AgentInspectInfo>>;
  readonly usageStats?: RunUsageStats;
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
  verificationInfo: VerificationInfo;
  readonly agentActivity: Map<string, AgentActivityEntry>;
  readonly agentLogs: Map<string, AgentActivityEntry[]>;
  readonly agentUsage: Map<
    string,
    {
      totalTokens: number;
      inputTokens: number;
      cachedInputTokens: number;
      outputTokens: number;
      costUsd: number;
    }
  >;
  readonly usageTotals: { inputTokens: number; cachedInputTokens: number; outputTokens: number };
  closed: boolean;
}

const LIVE_TOOL_LABELS: Readonly<Record<string, string>> = {
  read: "正在读取代码",
  write: "正在编写文件",
  edit: "正在修改代码",
  patch: "正在应用代码补丁",
  bash: "正在执行终端命令",
  pwsh: "正在执行终端命令",
  glob: "正在检索目录结构",
  grep: "正在搜索源码",
  propose_plan: "已提交模块拆分方案",
  run_verification: "正在运行隐藏测试",
  submit_work: "正在提交改动审查",
  submit_review: "已提交代码审查结论",
  signoff_qa: "已提交 QA 验收结论",
  report_bug: "已提报缺陷单",
  reply: "正在参与团队讨论",
  ask: "正在向同事发起问询",
  propose_contract_change: "正在提交接口变更建议",
};

function describeLiveActivity(event: NormalizedEvent): string | null {
  if (event.kind === "file_edit") {
    const clean = event.summary.replace(/^Modified\s+/i, "修改文件 ").trim();
    return clean ? clean.slice(0, 90) : "修改代码文件";
  }
  if (event.kind === "command") {
    const firstLine = event.summary.split(/\r?\n/)[0]?.trim() ?? "";
    return firstLine ? `执行命令：${firstLine.slice(0, 72)}` : "正在执行终端命令";
  }
  if (event.kind === "tool_call") {
    const rawTool = String(event.data.tool ?? event.summary.replace(/^tool_call:\s*/i, "")).trim();
    const shortTool = rawTool.replace(/^mcp__.+?__/, "");
    return LIVE_TOOL_LABELS[shortTool] ?? (shortTool ? `调用工具 ${shortTool}` : null);
  }
  if (event.kind === "error") return `遇到异常：${event.summary.slice(0, 72)}`;
  if (event.kind === "done") return "已完成本轮动作";
  return null;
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

  private recordAgentActivity(runId: string, agentId: string, event: NormalizedEvent): void {
    const session = this.sessions.get(runId);
    if (!session) return;
    if (event.kind === "usage") {
      const inTok = Number(event.data.input_tokens ?? 0);
      const cachedTok = Number(event.data.cached_input_tokens ?? 0);
      const outTok = Number(event.data.output_tokens ?? 0);
      const totTok = Number(event.tokens ?? 0);
      const cost = Number(event.costUsd ?? 0);
      if (Number.isFinite(inTok) && inTok > 0) session.usageTotals.inputTokens += inTok;
      if (Number.isFinite(cachedTok) && cachedTok > 0) session.usageTotals.cachedInputTokens += cachedTok;
      if (Number.isFinite(outTok) && outTok > 0) session.usageTotals.outputTokens += outTok;

      const cur = session.agentUsage.get(agentId) ?? {
        totalTokens: 0,
        inputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
      };
      if (Number.isFinite(totTok) && totTok > 0) cur.totalTokens += totTok;
      if (Number.isFinite(inTok) && inTok > 0) cur.inputTokens += inTok;
      if (Number.isFinite(cachedTok) && cachedTok > 0) cur.cachedInputTokens += cachedTok;
      if (Number.isFinite(outTok) && outTok > 0) cur.outputTokens += outTok;
      if (Number.isFinite(cost) && cost > 0) cur.costUsd = Number((cur.costUsd + cost).toFixed(6));
      session.agentUsage.set(agentId, cur);
    }
    const text = describeLiveActivity(event);
    if (!text) return;
    const entry: AgentActivityEntry = { summary: text, updatedAt: new Date().toISOString() };
    session.agentActivity.set(agentId, entry);
    const trail = session.agentLogs.get(agentId) ?? [];
    trail.unshift(entry);
    if (trail.length > 15) trail.length = 15;
    session.agentLogs.set(agentId, trail);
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
          this.recordAgentActivity(runId, agentId, event);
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
    const busVerify = session.bus.getDefaultVerificationCommand();
    const busVerifyStr = Array.isArray(busVerify) ? busVerify.join(" ") : String(busVerify ?? "");
    const verification: VerificationInfo =
      !session.verificationInfo.configured &&
      busVerifyStr &&
      !busVerifyStr.includes("process.exit(0)")
        ? { configured: true, command: busVerifyStr, detectedFrom: "architect_plan" }
        : session.verificationInfo;
    const agents = store.listAgents(session.runId);
    const agentActivity: Record<string, AgentActivityEntry> = {};
    for (const [aid, act] of session.agentActivity.entries()) {
      agentActivity[aid] = act;
    }
    const agentInspect: Record<string, AgentInspectInfo> = {};
    for (const ag of agents) {
      const { loadout } = resolveLoadoutForAgent(session.profile, ag.agentId, ag.role, ag.moduleId);
      const effortKey = ag.role === "developer" ? "dev" : ag.role;
      const au = session.agentUsage.get(ag.agentId) ?? {
        totalTokens: 0,
        inputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
      };
      const agHitRate =
        au.inputTokens > 0 ? Math.min(1, Number((au.cachedInputTokens / au.inputTokens).toFixed(4))) : 0;
      agentInspect[ag.agentId] = {
        slotId: ag.slotId,
        reasoningEffort:
          session.profile.models.role_reasoning_effort[ag.role] ??
          session.profile.models.role_reasoning_effort[effortKey] ??
          null,
        nativeSessionId: ag.nativeSessionId,
        worktreePath: ag.worktreePath,
        branchName: ag.branchName,
        equippedSkills: [...loadout.skills],
        equippedMcps: [...loadout.mcp_servers],
        enabledPlugins: [...loadout.enabled_plugins],
        customInstructions: loadout.custom_instructions,
        recentActions: [...(session.agentLogs.get(ag.agentId) ?? [])],
        usage: { ...au, cacheHitRate: agHitRate },
      };
    }
    const { inputTokens, cachedInputTokens, outputTokens } = session.usageTotals;
    const cacheHitRate =
      inputTokens > 0 ? Math.min(1, Number((cachedInputTokens / inputTokens).toFixed(4))) : 0;
    return {
      run: store.getRun(session.runId),
      modules: store.listModules(session.runId),
      agents,
      tickets: store.listTickets(session.runId),
      threads,
      openDecisions: store.listOpenDecisions(session.runId),
      revisions: store.listRevisions(session.runId),
      recentEvents: store.listEvents(session.runId).slice(-80),
      timelineMarkdown: renderWhiteboxTimelineMarkdown(store, session.runId),
      verification,
      agentActivity,
      agentInspect,
      usageStats: {
        inputTokens,
        cachedInputTokens,
        outputTokens,
        cacheHitRate,
        budgetLimitUsd: session.profile.policy.budget_limit_usd,
      },
    };
  }

  async resolveDecision(input: {
    runId?: string;
    decisionId: string;
    chosenOption: string;
    humanGuidance?: string | null;
    moduleOverrides?: Readonly<Record<string, number>>;
    verificationCommand?: string | null;
    autoDrain?: boolean;
  }): Promise<RunSnapshot> {
    const session = this.getSession(input.runId);
    if (input.moduleOverrides && typeof input.moduleOverrides === "object") {
      for (const [modId, count] of Object.entries(input.moduleOverrides)) {
        const n = Math.max(1, Math.min(3, Math.trunc(Number(count))));
        if (modId.trim() && Number.isFinite(n)) {
          session.profile.roles.module_overrides[modId.trim()] = n;
        }
      }
    }
    if (typeof input.verificationCommand === "string" && input.verificationCommand.trim()) {
      const cmd = input.verificationCommand.trim();
      session.bus.setDefaultVerificationCommand(cmd);
      session.verificationInfo = { configured: true, command: cmd, detectedFrom: "human_approval" };
    }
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
    threadId?: string | null;
    targetAgentId?: string | null;
    content: string;
    autoDrain?: boolean;
  }): Promise<RunSnapshot> {
    const session = this.getSession(input.runId);
    const target = typeof input.targetAgentId === "string" ? input.targetAgentId.trim() : "";
    await session.bus.interjectHuman(input.threadId, input.content, target || null);
    if (target) {
      const ag = session.store.getAgent(target);
      if (ag.state === "Working") {
        await session.router.steerTurn(session.runId, target, input.content).catch(() => false);
      }
    } else {
      for (const ag of session.store.listAgents(session.runId)) {
        if (ag.state === "Working") {
          await session.router.steerTurn(session.runId, ag.agentId, input.content).catch(() => false);
        }
      }
    }
    if (input.autoDrain) await this.drainWithQaGate(session);
    return this.emitSnapshot(session.runId);
  }

  /** Pause a single agent independently without interrupting sibling agents. */
  async pauseAgent(agentId: string, runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    session.store.getAgent(agentId);
    await session.scheduler.cancelAgentTurn(agentId);
    session.bus.transitionAgent(agentId, "Paused", { actor: "human" });
    return this.emitSnapshot(session.runId);
  }

  /** Resume a paused/blocked/errored agent and enqueue it to continue work. */
  async resumeAgent(agentId: string, runId?: string, autoDrain = false): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    const ag = session.store.getAgent(agentId);
    if (ag.state === "Paused" || ag.state === "Error" || ag.state === "Blocked_Human") {
      session.bus.transitionAgent(agentId, "Idle", { actor: "human" });
    }
    session.scheduler.enqueueWake(agentId, "human_resumed");
    if (autoDrain) await this.drainWithQaGate(session);
    return this.emitSnapshot(session.runId);
  }

  /** Interrupt a single agent's current turn (native Codex `turn/interrupt` / DSH cancel) and leave it Idle. */
  async interruptAgent(agentId: string, runId?: string): Promise<RunSnapshot> {
    const session = this.getSession(runId);
    const ag = session.store.getAgent(agentId);
    await session.scheduler.cancelAgentTurn(agentId);
    if (ag.state === "Working") {
      session.bus.transitionAgent(agentId, "Idle", { actor: "human" });
    }
    return this.emitSnapshot(session.runId);
  }

  /** Manually wake a single Idle/Error/Paused agent. */
  async wakeAgent(agentId: string, runId?: string, autoDrain = false): Promise<RunSnapshot> {
    return this.resumeAgent(agentId, runId, autoDrain);
  }

  /** Independently update a specific agent's Skills / MCP / Plugins / instructions live and persist to config. */
  updateAgentLoadout(
    agentId: string,
    loadoutInput: Partial<RoleLoadoutConfig>,
    runId?: string,
  ): RunSnapshot {
    const session = this.getSession(runId);
    const ag = session.store.getAgent(agentId);
    const current = resolveLoadoutForAgent(session.profile, ag.agentId, ag.role, ag.moduleId).loadout;
    const next = RoleLoadoutSchema.parse({ ...current, ...loadoutInput });
    session.profile.role_loadouts[ag.agentId] = next;
    this.configStore.applyPatch(
      { role_loadouts: { ...this.configStore.loadProfile(session.repoRoot).role_loadouts, [ag.agentId]: next } },
      { scope: "project", repoRoot: session.repoRoot },
    );
    session.store.recordEvent(session.runId, "AgentLoadoutUpdated", "human", {
      agentId: ag.agentId,
      payload: {
        mcp_servers: next.mcp_servers,
        skills: next.skills,
        enabled_plugins: next.enabled_plugins,
      },
    });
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

  /** PR-style net diff across all verified merges (`sourceBranch...integrationBranch`). */
  async getDeliverySummaryDiff(runId?: string): Promise<IntegrationSummaryDiff> {
    const session = this.getSession(runId);
    const run = session.store.getRun(session.runId);
    return getIntegrationSummaryDiff(session.repoRoot, {
      targetBranch: run.sourceBranch,
      integrationBranch: run.integrationBranch,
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
          this.recordAgentActivity(activeRun.runId, agentId, event);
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

  /**
   * PR Review -> Rework closure: when inspecting the pre-delivery diff and spotting issues,
   * send structured rework feedback back to the target module/developer, reopen the run to
   * `running`, create a rework ticket, and wake the owner to fix & re-verify.
   */
  async requestDeliveryRework(input: {
    runId?: string;
    feedback: string;
    moduleId?: string | null;
    targetAgentId?: string | null;
    autoDrain?: boolean;
  }): Promise<{ ticketId: string; assigneeAgentId: string; snapshot: RunSnapshot }> {
    const feedback = input.feedback.trim();
    if (!feedback) throw new Error("Rework feedback is required");
    const session = this.getSession(input.runId);
    const agents = session.store.listAgents(session.runId);
    const explicitTarget = input.targetAgentId?.trim();
    const modTarget = input.moduleId?.trim();

    const owner =
      (explicitTarget ? agents.find((a) => a.agentId === explicitTarget) : undefined) ??
      (modTarget
        ? agents.find((a) => a.role === "developer" && a.moduleId === modTarget)
        : undefined) ??
      agents.find((a) => a.role === "developer") ??
      agents.find((a) => a.role === "architect") ??
      agents[0];
    if (!owner) throw new RecordNotFoundError(`No agents available for rework in run ${session.runId}`);

    const run = session.store.getRun(session.runId);
    if (run.status !== "running") {
      session.store.updateRunStatus(session.runId, "running", "human");
    }
    const { revId, integrationSha, contractEpoch } = await session.bus.currentBaseline();
    const ticketId = shortId("RW");
    session.store.createTicket({
      ticketId,
      runId: session.runId,
      kind: "bug",
      title: `交付审阅返工：${feedback.slice(0, 64)}`,
      objective: `Human pre-delivery PR review requested changes:\n${feedback}\nPlease fix within your write_scope, run hidden verification, and resubmit.`,
      moduleId: owner.moduleId ?? modTarget ?? null,
      creatorAgentId: "human",
      assigneeAgentId: owner.agentId,
      basedOnRevId: revId,
      basedOnSha: integrationSha,
      contractEpoch,
      state: "In_Progress",
      actor: "human",
    });
    session.store.updateTicketHumanGuidance(ticketId, feedback, "In_Progress", false, "human");
    await session.bus.openThreadAndNotify({
      kind: "review",
      topic: `交付审阅打回 (${ticketId})`,
      relatedTicketId: ticketId,
      senderId: "human",
      recipientId: owner.agentId,
      messageKind: "human_interject",
      stance: "disagree",
      content: `[交付审阅打回 ${ticketId}] ${feedback}`,
      basedOnRevId: revId,
      wakeTargets: [owner.agentId],
      wakeReason: `delivery_rework:${ticketId}`,
      actor: "human",
    });
    if (owner.state === "Paused" || owner.state === "Error" || owner.state === "Blocked_Human") {
      session.bus.transitionAgent(owner.agentId, "Idle", { actor: "human" });
    } else if (owner.state === "Working") {
      await session.router.steerTurn(session.runId, owner.agentId, feedback).catch(() => false);
    }

    if (input.autoDrain) {
      await this.drainWithQaGate(session);
    }
    return {
      ticketId,
      assigneeAgentId: owner.agentId,
      snapshot: this.emitSnapshot(session.runId),
    };
  }

  async closeRun(runId?: string): Promise<void> {
    const session = this.getSession(runId);
    if (session.closed) return;
    session.closed = true;
    await session.scheduler.cancelAllActiveTurns().catch(() => {});
    session.tokens.revokeAllForRun(session.runId);
    await session.router.dispose();
    if (session.mcpBridge) await session.mcpBridge.stop();
    session.db.close();
    session.lock.release();
  }

  async closeAll(): Promise<void> {
    for (const id of [...this.sessions.keys()]) await this.closeRun(id);
  }
}
