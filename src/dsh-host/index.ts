/**
 * Single-process DeepSeek Harness Cordis Host Plugin (`dsh-plugin-ai-team`).
 *
 * Zero Python subprocesses and zero external bridge daemon:
 * - Hot-syncs DSH volatile plugin config directly into `~/.ai_team/config.json`.
 * - Runs `TeamOrchestrator` + `node:sqlite` + `GitRunner` directly inside DSH's Node 24 host.
 * - Starts an embedded `127.0.0.1` SSE `LiveRoomServer` powering the native left-sidebar
 *   「AI 团队实时协作室」 panel.
 */

import { collectModelCatalog } from "../adapters/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../runtime/index.js";
import { buildDshVolatileConfigSchema } from "./config-schema.js";
import { syncDshConfigToStore } from "./config-sync.js";
import { DEFAULT_LIVE_ROOM_PORT, LiveRoomServer } from "./live-room-server.js";

export { buildProfilePatchFromDshConfig, syncDshConfigToStore } from "./config-sync.js";
export { DEFAULT_LIVE_ROOM_PORT, LiveRoomServer } from "./live-room-server.js";
export const Config = await buildDshVolatileConfigSchema();

export interface DshToolDefinition {
  name: string;
  host: "independent";
  description: string;
  parameters: Record<string, unknown>;
  output: {
    schema: Record<string, unknown>;
    render: (args: unknown, value: unknown) => { type: "text"; text: string }[];
  };
  execute: (args: Record<string, unknown>, callCtx?: Record<string, unknown>) => Promise<unknown>;
  presentCall: (args: unknown) => Record<string, unknown>;
}

export interface DshHostContext {
  tools: {
    register(tool: DshToolDefinition): void;
  };
  on?(event: string, listener: (...args: unknown[]) => void): void;
}

export const name = "ai-team-orchestrator";
export const inject = ["tools"];

function resolveHostCwd(callCtx?: Record<string, unknown>): string {
  const session = callCtx?.session as Record<string, unknown> | undefined;
  return String(
    callCtx?.cwd ??
      callCtx?.workdir ??
      callCtx?.workspaceRoot ??
      session?.cwd ??
      process.cwd(),
  );
}

function makeTool(options: {
  toolName: string;
  title: string;
  description: string;
  properties: Record<string, unknown>;
  required?: string[];
  handler: (args: Record<string, unknown>, callCtx?: Record<string, unknown>) => Promise<unknown>;
}): DshToolDefinition {
  return {
    name: options.toolName,
    host: "independent",
    description: options.description,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: options.properties,
      required: options.required ?? [],
    },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => {
        const rec = value as Record<string, unknown> | null;
        if (rec && typeof rec.markdown === "string" && rec.markdown.trim()) {
          return [{ type: "text", text: rec.markdown }];
        }
        return [{ type: "text", text: JSON.stringify(value, null, 2) }];
      },
    },
    execute: (args, callCtx) => options.handler(args ?? {}, callCtx),
    presentCall: (args) => ({
      card: "generic",
      title: options.title,
      kind: "other",
      rawInput: args,
    }),
  };
}

export interface AppliedDshHostHandle {
  readonly orchestrator: TeamOrchestrator;
  readonly liveRoom: LiveRoomServer;
  dispose(): Promise<void>;
}

/**
 * Cordis plugin entrypoint. Also returns a handle for clean programmatic lifecycle management & tests.
 */
export function apply(
  ctx: DshHostContext,
  config: Record<string, unknown> = {},
  options?: {
    configStore?: LayeredConfigStore;
    orchestrator?: TeamOrchestrator;
    liveRoomPort?: number;
  },
): AppliedDshHostHandle {
  const configStore = options?.configStore ?? new LayeredConfigStore();
  const orchestrator = options?.orchestrator ?? new TeamOrchestrator({ configStore });
  const liveRoom = new LiveRoomServer(
    orchestrator,
    options?.liveRoomPort ?? DEFAULT_LIVE_ROOM_PORT,
  );

  const safeSync = (): void => {
    try {
      syncDshConfigToStore(configStore, config);
    } catch {
      // Never block host startup if a partial volatile config is mid-edit.
    }
  };
  safeSync();
  ctx.on?.("loader/volatile-update", safeSync);

  void liveRoom.start().catch(() => {
    // Non-fatal if loopback port unavailable in restricted environment.
  });

  const dispose = async (): Promise<void> => {
    await liveRoom.stop();
    await orchestrator.closeAll();
  };
  ctx.on?.("dispose", () => {
    void dispose();
  });

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_list_models",
      title: "列出宿主与跨平台可用模型",
      description:
        "Discover available models across configured slots, DeepSeek Harness, Claude Code, Codex, and OpenAI-compatible endpoints.",
      properties: {
        probe_http: { type: "boolean", description: "Probe OpenAI-compatible /v1/models endpoints." },
      },
      handler: async (args) => {
        const cfg = configStore.loadGlobalConfig();
        const snap = await collectModelCatalog({
          slots: cfg.slots,
          probeHttp: Boolean(args.probe_http),
        });
        return { ok: true, ...snap };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_get_config",
      title: "查看 AI Team 分层 JSON 配置",
      description: "Inspect effective global (~/.ai_team/config.json) and project (.ai_team/profile.json) configuration.",
      properties: {
        repo_root: { type: "string", description: "Optional Git repository root path." },
      },
      handler: async (args, callCtx) => {
        const repoRoot = String(args.repo_root ?? resolveHostCwd(callCtx));
        const globalCfg = configStore.loadGlobalConfig();
        const effectiveProfile = configStore.loadProfile(repoRoot);
        return { ok: true, global: globalCfg, effective_profile: effectiveProfile };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_configure",
      title: "更新 AI Team JSON 配置",
      description: "Update AI Team configuration globally or for the current project repository.",
      properties: {
        repo_root: { type: "string" },
        scope: { type: "string", enum: ["global", "project"] },
        roles: { type: "object" },
        models: { type: "object" },
        policy: { type: "object" },
        custom_roles: { type: "array" },
      },
      handler: async (args, callCtx) => {
        const repoRoot = String(args.repo_root ?? resolveHostCwd(callCtx));
        const scope = args.scope === "project" ? "project" : "global";
        const { repo_root: _r, scope: _s, ...patch } = args;
        const saved = configStore.applyPatch(patch, { scope, repoRoot });
        return { ok: true, scope, config: saved };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_start",
      title: "启动隔离多智能体工程编排",
      description:
        "Orchestrate isolated multi-agent engineering with Git write_guard/sparse isolation, hidden Shadow Verification, and serialized merge gating.",
      properties: {
        goal: { type: "string", description: "Engineering goal to accomplish." },
        repo_root: { type: "string", description: "Optional Git repository path; defaults to current workspace." },
        background: { type: "boolean", description: "Run turns asynchronously and monitor in live sidebar." },
      },
      required: ["goal"],
      handler: async (args, callCtx) => {
        const repoRoot = String(args.repo_root ?? resolveHostCwd(callCtx));
        const snap = await orchestrator.startRun({
          goal: String(args.goal),
          repoRoot,
          autoDrain: args.background !== true,
          runInBackground: args.background === true,
        });
        return {
          ok: true,
          run_id: snap.run.runId,
          status: snap.run.status,
          open_decisions: snap.openDecisions,
          markdown: snap.timelineMarkdown,
        };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_status",
      title: "查看 AI Team 协作进度与实时讨论",
      description: "Inspect live agents, tickets, discussion threads, and open human decisions.",
      properties: {
        run_id: { type: "string", description: "Optional run ID; defaults to latest active run." },
      },
      handler: async (args) => {
        const snap = orchestrator.getSnapshot(
          typeof args.run_id === "string" ? args.run_id : undefined,
        );
        return {
          ok: true,
          run_id: snap.run.runId,
          status: snap.run.status,
          open_decisions: snap.openDecisions,
          markdown: snap.timelineMarkdown,
        };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_decide",
      title: "提交人类拍板裁决",
      description: "Resolve a pending decision card (approve_plan, reject_plan with guidance, debate ruling, etc.).",
      properties: {
        run_id: { type: "string" },
        decision_id: { type: "string" },
        option: { type: "string" },
        guidance: { type: "string" },
        background: { type: "boolean" },
      },
      required: ["decision_id", "option"],
      handler: async (args) => {
        const snap = await orchestrator.resolveDecision({
          runId: typeof args.run_id === "string" ? args.run_id : undefined,
          decisionId: String(args.decision_id),
          chosenOption: String(args.option),
          humanGuidance: typeof args.guidance === "string" ? args.guidance : null,
          autoDrain: args.background !== true,
        });
        return {
          ok: true,
          run_id: snap.run.runId,
          status: snap.run.status,
          open_decisions: snap.openDecisions,
          markdown: snap.timelineMarkdown,
        };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_interject",
      title: "向协作讨论串插话指导",
      description: "Inject human guidance into an active discussion thread and wake participating agents.",
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string" },
        content: { type: "string" },
      },
      required: ["thread_id", "content"],
      handler: async (args) => {
        const snap = await orchestrator.interjectHuman({
          runId: typeof args.run_id === "string" ? args.run_id : undefined,
          threadId: String(args.thread_id),
          content: String(args.content),
        });
        return {
          ok: true,
          run_id: snap.run.runId,
          markdown: snap.timelineMarkdown,
        };
      },
    }),
  );

  ctx.tools.register(
    makeTool({
      toolName: "ai_team_deliver",
      title: "确认交付合并至主分支",
      description: "Explicitly merge verified team/integration branch into target main branch.",
      properties: {
        run_id: { type: "string" },
      },
      handler: async (args) => {
        const { deliveredSha, snapshot } = await orchestrator.deliverToMain(
          typeof args.run_id === "string" ? args.run_id : undefined,
        );
        return {
          ok: true,
          run_id: snapshot.run.runId,
          delivered_sha: deliveredSha,
          status: snapshot.run.status,
          markdown: snapshot.timelineMarkdown,
        };
      },
    }),
  );

  return { orchestrator, liveRoom, dispose };
}
