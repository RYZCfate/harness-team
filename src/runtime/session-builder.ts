/** Unified RunSession builder, core team spawner, and dynamic plan materializer. */

import { AdapterRouter, buildAdapterForSlot, type HarnessAdapter } from "../adapters/index.js";
import { CollaborationBus } from "../bus/index.js";
import {
  shortId,
  type AgentRecord,
  type ExecutorSlot,
  type NormalizedEvent,
  type TeamProfile,
} from "../domain/index.js";
import { GitRunner, MergeGate, ScopeGuard, WorktreeManager } from "../git-plane/index.js";
import { McpCollaborationServer, McpHttpBridge, TurnTokenRegistry } from "../mcp/index.js";
import { WakeupScheduler } from "../scheduler/index.js";
import type { Database, RuntimeLock, StateRepository } from "../storage/index.js";
import { ShadowVerifier } from "../verifier/index.js";
import { resolveHostAndRegistryMcps } from "./host-inventory.js";
import type { RunSession } from "./orchestrator.js";
import {
  collectReferencedSlotIds,
  materializeDynamicSlots,
  resolveSlotId,
} from "./slot-resolver.js";
import { detectProjectVerificationCommand } from "./verify-detector.js";

export interface AssembleSessionInput {
  readonly runId: string;
  readonly repoRoot: string;
  readonly profile: TeamProfile;
  readonly slots: readonly ExecutorSlot[];
  readonly lock: RuntimeLock;
  readonly db: Database;
  readonly store: StateRepository;
  readonly runner: GitRunner;
  readonly worktrees?: WorktreeManager;
  readonly scopeGuard?: ScopeGuard;
  readonly verificationCommand?: readonly string[] | string;
  readonly defaultVerificationCommand?: readonly string[] | string;
  readonly adapterOverride?: HarnessAdapter;
  readonly startHttpMcp?: boolean;
  readonly recordDetectedVerify?: boolean;
  readonly onStateChange: () => void;
  readonly onLiveEvent: (agentId: string, event: NormalizedEvent) => void;
}

export async function spawnAgentInSession(
  session: RunSession,
  input: {
    agentId: string;
    role: AgentRecord["role"];
    integrationSha: string;
    moduleId?: string | null;
    writeScope: readonly string[];
    readContracts?: readonly string[];
    hideTests: boolean;
    slotOverride?: string | null;
    adapterOverride?: boolean;
  },
): Promise<AgentRecord> {
  const { worktreePath, branchName } = await session.worktrees.createAgentWorktree(
    session.repoRoot,
    {
      agentId: input.agentId,
      integrationSha: input.integrationSha,
      writeScope: input.writeScope,
      contractPaths: input.readContracts ?? [],
      isolationMode: session.profile.policy.isolation_mode,
      hideTests: input.hideTests,
    },
  );
  const slotId = input.adapterOverride
    ? "default-override"
    : (input.slotOverride ?? resolveSlotId(session.profile, input.agentId, input.role));
  session.router.registerAgentSlot(input.agentId, slotId);
  return session.store.createAgent({
    agentId: input.agentId,
    runId: session.runId,
    role: input.role,
    moduleId: input.moduleId ?? null,
    slotId,
    worktreePath,
    branchName,
    currentRevId: 1,
    lastGreenSha: input.integrationSha,
    writeScope: input.writeScope,
    readContracts: input.readContracts ?? [],
  });
}

export async function spawnCoreTeam(
  session: RunSession,
  integrationSha: string,
  adapterOverride?: boolean,
): Promise<void> {
  const { profile } = session;
  const baseRoles: readonly {
    count: number;
    prefix: string;
    role: AgentRecord["role"];
    writeScope: readonly string[];
  }[] = [
    { count: profile.roles.architect, prefix: "architect", role: "architect", writeScope: ["contracts/**", "docs/**"] },
    { count: profile.roles.qa, prefix: "qa", role: "qa", writeScope: ["tests/**"] },
    { count: profile.roles.reviewer, prefix: "reviewer", role: "reviewer", writeScope: [] },
  ];
  for (const cfg of baseRoles) {
    for (let i = 1; i <= cfg.count; i += 1) {
      await spawnAgentInSession(session, {
        agentId: `${cfg.prefix}-${i}`,
        role: cfg.role,
        integrationSha,
        writeScope: cfg.writeScope,
        hideTests: false,
        adapterOverride,
      });
    }
  }
  for (const cr of profile.custom_roles) {
    const mappedRole: AgentRecord["role"] =
      cr.stage === "develop" ? "developer" : cr.stage === "verify" ? "qa" : "reviewer";
    for (let i = 1; i <= cr.count; i += 1) {
      await spawnAgentInSession(session, {
        agentId: `${cr.role_id}-${i}`,
        role: mappedRole,
        integrationSha,
        moduleId: cr.stage === "develop" ? cr.role_id : null,
        writeScope: cr.write_scope,
        hideTests: cr.stage === "develop" ? profile.policy.hide_tests_from_devs : false,
        slotOverride: cr.slot_id && cr.slot_id !== "inherit" ? cr.slot_id : null,
        adapterOverride,
      });
    }
  }
}

export function attachPlanApprovedHandler(
  session: RunSession,
  options: { readonly adapterOverride?: boolean; readonly onSnapshot: () => void },
): void {
  const { runId, repoRoot, profile, store, runner, scheduler } = session;
  session.bus.setPlanApprovedCallback(async (initialTickets) => {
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
        await spawnAgentInSession(session, {
          agentId: devId,
          role: "developer",
          integrationSha: latestSha,
          moduleId: mod.moduleId,
          writeScope: mod.writeScope,
          readContracts: mod.contractPaths,
          hideTests: profile.policy.hide_tests_from_devs,
          adapterOverride: options.adapterOverride,
        });
        existingAgents.add(devId);
        spawned.push(devId);
      }
    }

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
      const tid = shortId("T");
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
    options.onSnapshot();
    return spawned;
  });
}

export async function assembleRunSession(input: AssembleSessionInput): Promise<RunSession> {
  const { runId, repoRoot, profile, store, runner } = input;
  const referencedSids = collectReferencedSlotIds(profile);
  const slotsById = materializeDynamicSlots(input.slots, referencedSids);
  const usesExternal =
    !input.adapterOverride &&
    [...referencedSids].some((sid) => {
      const slot = slotsById.get(sid);
      return slot !== undefined && slot.kind !== "mock";
    });

  const worktrees = input.worktrees ?? new WorktreeManager(runner);
  const scopeGuard = input.scopeGuard ?? new ScopeGuard(runner);
  const verifier = new ShadowVerifier(worktrees);
  const tokens = new TurnTokenRegistry();
  const detectedVerify =
    !input.verificationCommand && !input.defaultVerificationCommand
      ? detectProjectVerificationCommand(repoRoot)
      : null;
  const explicitVerify = input.verificationCommand ?? input.defaultVerificationCommand ?? null;
  const formatCmd = (c: readonly string[] | string): string =>
    Array.isArray(c) ? c.join(" ") : String(c);
  const verificationInfo = explicitVerify
    ? { configured: true, command: formatCmd(explicitVerify), detectedFrom: "configured" }
    : detectedVerify
      ? {
          configured: true,
          command: formatCmd(detectedVerify.command),
          detectedFrom: detectedVerify.detectedFrom,
        }
      : { configured: false, command: null, detectedFrom: null };
  const verifyCmd: readonly string[] | string =
    explicitVerify ??
    detectedVerify?.command ?? [process.execPath, "-e", "process.exit(0)"];
  if (detectedVerify && input.recordDetectedVerify) {
    store.recordEvent(runId, "VerificationCommandDetected", "orchestrator", {
      payload: { command: [...detectedVerify.command], detected_from: detectedVerify.detectedFrom },
    });
  } else if (!verificationInfo.configured && input.recordDetectedVerify) {
    store.recordEvent(runId, "VerificationCommandMissing", "orchestrator", {
      payload: {
        warning:
          "No project test command detected; verification defaults to no-op until configured.",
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
  if (usesExternal || input.startHttpMcp) {
    mcpBridge = new McpHttpBridge(mcpServer, 0);
    mcpEndpoint = await mcpBridge.start();
  }

  const adaptersBySlot = new Map<string, HarnessAdapter>();
  if (input.adapterOverride) {
    adaptersBySlot.set("default-override", input.adapterOverride);
  } else {
    for (const [sid, slot] of slotsById.entries()) {
      adaptersBySlot.set(sid, buildAdapterForSlot(slot, mcpServer));
    }
  }
  const agentSlotMap = new Map<string, string>(
    store
      .listAgents(runId)
      .map((a) => [a.agentId, input.adapterOverride ? "default-override" : a.slotId]),
  );
  const router = new AdapterRouter({
    adaptersBySlot,
    agentSlotMap,
    defaultSlotId: input.adapterOverride ? "default-override" : profile.models.default_slot_id,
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
    onStateChange: input.onStateChange,
    onLiveEvent: input.onLiveEvent,
  });

  const session: RunSession = {
    runId,
    repoRoot,
    profile,
    lock: input.lock,
    db: input.db,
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
    verificationInfo,
    agentActivity: new Map(),
    agentLogs: new Map(),
    agentUsage: new Map(),
    usageTotals: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 },
    closed: false,
  };
  attachPlanApprovedHandler(session, {
    adapterOverride: Boolean(input.adapterOverride),
    onSnapshot: input.onStateChange,
  });
  return session;
}
