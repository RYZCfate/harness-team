/** Shared control-plane tool execution service across Codex plugin, DSH host, and stdio MCP. */

import path from "node:path";

import { collectModelCatalog } from "../adapters/index.js";
import type { LayeredConfigStore } from "./config-store.js";
import { discoverHostInventory } from "./host-inventory.js";
import type { RunSnapshot, TeamOrchestrator } from "./orchestrator.js";

const CONFIG_PATCH_KEYS = [
  "roles",
  "models",
  "policy",
  "custom_roles",
  "mcp_registry",
  "role_loadouts",
  "custom_api_slots",
] as const;

export function extractConfigPatch(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const key of CONFIG_PATCH_KEYS) {
    if (args[key] !== undefined) patch[key] = args[key];
  }
  return patch;
}

export class ControlToolService {
  readonly orchestrator: TeamOrchestrator;
  readonly configStore: LayeredConfigStore;

  constructor(orchestrator: TeamOrchestrator, configStore?: LayeredConfigStore) {
    this.orchestrator = orchestrator;
    this.configStore = configStore ?? orchestrator.configStore;
  }

  async listModels(args: Readonly<Record<string, unknown>> = {}): Promise<Record<string, unknown>> {
    const cfg = this.configStore.loadGlobalConfig();
    const cat = await collectModelCatalog({
      slots: cfg.slots,
      probeHttp: Boolean(args.probe_http ?? false),
    });
    return {
      ok: true,
      default_slot_id: cfg.profile.models.default_slot_id,
      role_overrides: cfg.profile.models.role_overrides,
      entries: cat.entries,
      warnings: cat.warnings,
    };
  }

  getConfig(args: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
    const repoRoot = typeof args.repo_root === "string" ? args.repo_root : undefined;
    const globalCfg = this.configStore.loadGlobalConfig();
    return {
      ok: true,
      config_path: this.configStore.globalConfigPath,
      profile: this.configStore.loadProfile(repoRoot),
      slots: globalCfg.slots,
    };
  }

  configure(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const scope = args.scope === "project" ? "project" : "global";
    const repoRoot = typeof args.repo_root === "string" ? args.repo_root : undefined;
    const saved = this.configStore.applyPatch(extractConfigPatch(args), { scope, repoRoot });
    return {
      ok: true,
      scope,
      config_path: this.configStore.globalConfigPath,
      profile: saved.profile,
      slots: saved.slots,
    };
  }

  getInventory(args: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
    const repoRoot = typeof args.repo_root === "string" ? args.repo_root : undefined;
    const profile = this.configStore.loadProfile(repoRoot);
    const inv = discoverHostInventory({ repoRoot, registeredMcps: profile.mcp_registry });
    return { ok: true, ...inv };
  }

  async startRun(
    args: Readonly<Record<string, unknown>>,
    options?: { readonly defaultStartHttpMcp?: boolean; readonly defaultAutoDrain?: boolean },
  ): Promise<RunSnapshot> {
    const goal = String(args.goal ?? "").trim();
    if (!goal) throw new Error("goal is required");
    const repoRoot = path.resolve(String(args.repo_root ?? process.cwd()));
    return this.orchestrator.startRun({
      goal,
      repoRoot,
      verificationCommand:
        typeof args.verification_command === "string" && args.verification_command.trim()
          ? args.verification_command.trim()
          : undefined,
      autoDrain: Boolean(args.auto_drain ?? options?.defaultAutoDrain ?? true),
      startHttpMcp: options?.defaultStartHttpMcp ?? true,
    });
  }

  getStatus(args: Readonly<Record<string, unknown>> = {}): RunSnapshot | null {
    const runId = typeof args.run_id === "string" ? args.run_id : undefined;
    if (!runId && !this.orchestrator.getLatestRunId()) return null;
    return this.orchestrator.getSnapshot(runId);
  }

  async decide(args: Readonly<Record<string, unknown>>): Promise<RunSnapshot> {
    const decisionId = String(args.decision_id ?? "").trim();
    const chosenOption = String(args.chosen_option ?? "").trim();
    if (!decisionId || !chosenOption) {
      throw new Error("decision_id and chosen_option are required");
    }
    const rawMods =
      typeof args.module_overrides === "object" && args.module_overrides !== null
        ? (args.module_overrides as Record<string, number>)
        : undefined;
    return this.orchestrator.resolveDecision({
      runId: typeof args.run_id === "string" ? args.run_id : undefined,
      decisionId,
      chosenOption,
      humanGuidance: typeof args.human_guidance === "string" ? args.human_guidance : null,
      moduleOverrides: rawMods,
      verificationCommand:
        typeof args.verification_command === "string" ? args.verification_command : null,
      autoDrain: args.auto_drain !== false,
    });
  }

  async interject(args: Readonly<Record<string, unknown>>): Promise<RunSnapshot> {
    const threadId = typeof args.thread_id === "string" ? args.thread_id.trim() : "";
    const targetAgentId = typeof args.target_agent === "string" ? args.target_agent.trim() : "";
    const content = String(args.content ?? "").trim();
    if (!content) throw new Error("content is required");
    return this.orchestrator.interjectHuman({
      runId: typeof args.run_id === "string" ? args.run_id : undefined,
      threadId: threadId || null,
      targetAgentId: targetAgentId || null,
      content,
      autoDrain: args.auto_drain === true,
    });
  }

  async controlAgent(args: Readonly<Record<string, unknown>>): Promise<{
    agent_id: string;
    action: "pause" | "resume" | "interrupt" | "wake";
    snapshot: RunSnapshot;
  }> {
    const agentId = String(args.agent_id ?? "").trim();
    const action = String(args.action ?? "").trim();
    const runId = typeof args.run_id === "string" ? args.run_id : undefined;
    if (!agentId) throw new Error("agent_id is required");
    if (action === "pause") {
      return { agent_id: agentId, action, snapshot: await this.orchestrator.pauseAgent(agentId, runId) };
    }
    if (action === "resume") {
      return {
        agent_id: agentId,
        action,
        snapshot: await this.orchestrator.resumeAgent(agentId, runId, args.auto_drain === true),
      };
    }
    if (action === "interrupt") {
      return {
        agent_id: agentId,
        action,
        snapshot: await this.orchestrator.interruptAgent(agentId, runId),
      };
    }
    if (action === "wake") {
      return {
        agent_id: agentId,
        action,
        snapshot: await this.orchestrator.wakeAgent(agentId, runId, args.auto_drain === true),
      };
    }
    throw new Error(`Unsupported agent action: ${action} (expected pause | resume | interrupt | wake)`);
  }

  updateAgentLoadout(args: Readonly<Record<string, unknown>>): {
    agent_id: string;
    snapshot: RunSnapshot;
  } {
    const agentId = String(args.agent_id ?? "").trim();
    if (!agentId) throw new Error("agent_id is required");
    const runId = typeof args.run_id === "string" ? args.run_id : undefined;
    const loadout =
      typeof args.loadout === "object" && args.loadout !== null
        ? (args.loadout as Record<string, unknown>)
        : {};
    return {
      agent_id: agentId,
      snapshot: this.orchestrator.updateAgentLoadout(agentId, loadout, runId),
    };
  }

  async deliver(args: Readonly<Record<string, unknown>> = {}): Promise<{
    deliveredSha: string;
    snapshot: RunSnapshot;
  }> {
    return this.orchestrator.deliverToMain(
      typeof args.run_id === "string" ? args.run_id : undefined,
    );
  }

  async requestRework(args: Readonly<Record<string, unknown>>): Promise<{
    ticketId: string;
    assigneeAgentId: string;
    snapshot: RunSnapshot;
  }> {
    const feedback = String(args.feedback ?? "").trim();
    if (!feedback) throw new Error("feedback is required");
    return this.orchestrator.requestDeliveryRework({
      runId: typeof args.run_id === "string" ? args.run_id : undefined,
      feedback,
      moduleId: typeof args.module_id === "string" ? args.module_id : null,
      targetAgentId: typeof args.target_agent === "string" ? args.target_agent : null,
      autoDrain: args.auto_drain === true,
    });
  }

  async getDiff(args: Readonly<Record<string, unknown>>): Promise<{
    ok: true;
    run_id: string;
    rev_id: number;
    diff: string;
  }> {
    const runId =
      typeof args.run_id === "string" ? args.run_id : this.orchestrator.getLatestRunId();
    const revId = Number(args.rev_id);
    if (!runId || !Number.isFinite(revId)) throw new Error("run_id and numeric rev_id are required");
    const diff = await this.orchestrator.getRevisionDiff(runId, revId);
    return { ok: true, run_id: runId, rev_id: revId, diff };
  }

  async controlRun(args: Readonly<Record<string, unknown>>): Promise<{
    action: "pause" | "resume" | "stop";
    snapshot: RunSnapshot;
  }> {
    const action = String(args.action ?? "");
    const runId = typeof args.run_id === "string" ? args.run_id : undefined;
    if (action === "pause") return { action, snapshot: await this.orchestrator.pauseRun(runId) };
    if (action === "resume") {
      return {
        action,
        snapshot: await this.orchestrator.resumeRun(runId, args.auto_drain !== false),
      };
    }
    if (action === "stop") return { action, snapshot: await this.orchestrator.stopRun(runId) };
    throw new Error(`Unsupported action: ${action} (expected pause | resume | stop)`);
  }
}
