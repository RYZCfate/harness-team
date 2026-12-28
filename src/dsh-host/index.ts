/**
 * Single-process DeepSeek Harness Cordis Host Plugin (`dsh-plugin-ai-team`).
 *
 * Hot-syncs DSH volatile plugin config into `~/.ai_team/config.json`, runs `TeamOrchestrator`
 * in-process, and starts the embedded `127.0.0.1` SSE `LiveRoomServer`.
 */

import {
  ControlToolService,
  LayeredConfigStore,
  TeamOrchestrator,
  summarizeRunSnapshot,
  type RunSnapshot,
} from "../runtime/index.js";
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
  tools: { register(tool: DshToolDefinition): void };
  on?(event: string, listener: (...args: unknown[]) => void): void;
}

export const name = "ai-team-orchestrator";
export const inject = ["tools"];

function resolveHostCwd(callCtx?: Record<string, unknown>): string {
  const session = callCtx?.session as Record<string, unknown> | undefined;
  return String(
    callCtx?.cwd ?? callCtx?.workdir ?? callCtx?.workspaceRoot ?? session?.cwd ?? process.cwd(),
  );
}

function formatRunResult(snap: RunSnapshot): Record<string, unknown> {
  return {
    ok: true,
    run_id: snap.run.runId,
    status: snap.run.status,
    open_decisions: snap.openDecisions,
    markdown: summarizeRunSnapshot(snap),
    timeline_markdown: snap.timelineMarkdown,
  };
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
    presentCall: (args) => ({ card: "generic", title: options.title, kind: "other", rawInput: args }),
  };
}

export interface AppliedDshHostHandle {
  readonly orchestrator: TeamOrchestrator;
  readonly liveRoom: LiveRoomServer;
  dispose(): Promise<void>;
}

/** Cordis plugin entrypoint. Also returns a handle for clean programmatic lifecycle management & tests. */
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
  const tools = new ControlToolService(orchestrator, configStore);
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

  const specs: Parameters<typeof makeTool>[0][] = [
    {
      toolName: "ai_team_list_models",
      title: "列出宿主与跨平台可用模型",
      description:
        "Discover available models across configured slots, DeepSeek Harness, Claude Code, Codex, and OpenAI-compatible endpoints.",
      properties: {
        probe_http: { type: "boolean", description: "Probe OpenAI-compatible /v1/models endpoints." },
      },
      handler: (args) => tools.listModels(args),
    },
    {
      toolName: "ai_team_get_config",
      title: "查看 AI Team 分层 JSON 配置",
      description: "Inspect effective global (~/.ai_team/config.json) and project (.ai_team/profile.json) configuration.",
      properties: { repo_root: { type: "string", description: "Optional Git repository root path." } },
      handler: async (args, callCtx) => {
        const repoRoot = String(args.repo_root ?? resolveHostCwd(callCtx));
        return {
          ok: true,
          global: configStore.loadGlobalConfig(),
          effective_profile: configStore.loadProfile(repoRoot),
        };
      },
    },
    {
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
        custom_api_slots: { type: "array" },
        mcp_registry: { type: "array" },
        role_loadouts: { type: "object" },
      },
      handler: async (args, callCtx) => {
        const repoRoot = String(args.repo_root ?? resolveHostCwd(callCtx));
        const scope = args.scope === "project" ? "project" : "global";
        const { repo_root: _r, scope: _s, ...patch } = args;
        const saved = configStore.applyPatch(patch, { scope, repoRoot });
        return { ok: true, scope, config: saved };
      },
    },
    {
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
      handler: async (args, callCtx) =>
        formatRunResult(
          await orchestrator.startRun({
            goal: String(args.goal),
            repoRoot: String(args.repo_root ?? resolveHostCwd(callCtx)),
            autoDrain: args.background !== true,
            runInBackground: args.background === true,
            startHttpMcp: true,
          }),
        ),
    },
    {
      toolName: "ai_team_status",
      title: "查看 AI Team 协作进度与实时讨论",
      description: "Inspect live agents, tickets, discussion threads, and open human decisions.",
      properties: {
        run_id: { type: "string", description: "Optional run ID; defaults to latest active run." },
      },
      handler: async (args) =>
        formatRunResult(
          orchestrator.getSnapshot(typeof args.run_id === "string" ? args.run_id : undefined),
        ),
    },
    {
      toolName: "ai_team_decide",
      title: "提交人类拍板裁决",
      description: "Resolve a pending decision card (approve_plan, reject_plan with guidance, debate ruling, etc.).",
      properties: {
        run_id: { type: "string" },
        decision_id: { type: "string" },
        option: { type: "string" },
        guidance: { type: "string" },
        module_overrides: { type: "object" },
        verification_command: { type: "string" },
        background: { type: "boolean" },
      },
      required: ["decision_id", "option"],
      handler: async (args) =>
        formatRunResult(
          await tools.decide({
            run_id: args.run_id,
            decision_id: args.decision_id,
            chosen_option: args.option,
            human_guidance: args.guidance,
            module_overrides: args.module_overrides,
            verification_command: args.verification_command,
            auto_drain: args.background !== true,
          }),
        ),
    },
    {
      toolName: "ai_team_interject",
      title: "向全队、讨论串或指定成员插话指导",
      description:
        "Send human guidance to the whole team, a discussion thread, or a specific `target_agent` (keeps other agents' contexts clean).",
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string" },
        target_agent: { type: "string", description: "Optional specific agentId for directed guidance." },
        content: { type: "string" },
      },
      required: ["content"],
      handler: async (args) => {
        const snap = await tools.interject(args);
        return {
          ok: true,
          run_id: snap.run.runId,
          markdown: summarizeRunSnapshot(snap),
          timeline_markdown: snap.timelineMarkdown,
        };
      },
    },
    {
      toolName: "ai_team_agent_control",
      title: "独立操控单个 AI 成员（暂停/恢复/打断/装备）",
      description:
        "Independently pause, resume, interrupt, wake, or update Skills/MCP loadout of a single agent.",
      properties: {
        run_id: { type: "string" },
        agent_id: { type: "string" },
        action: { type: "string", enum: ["pause", "resume", "interrupt", "wake", "update_loadout"] },
        loadout: { type: "object" },
      },
      required: ["agent_id", "action"],
      handler: async (args) => {
        const action = String(args.action ?? "");
        if (action === "update_loadout") {
          const { agent_id, snapshot } = tools.updateAgentLoadout(args);
          return {
            ok: true,
            agent_id,
            action,
            markdown: `已更新成员 \`${agent_id}\` 的独立装备。\n\n${summarizeRunSnapshot(snapshot)}`,
          };
        }
        const { agent_id, snapshot } = await tools.controlAgent(args);
        return {
          ok: true,
          agent_id,
          action,
          markdown: summarizeRunSnapshot(snapshot),
          timeline_markdown: snapshot.timelineMarkdown,
        };
      },
    },
    {
      toolName: "ai_team_deliver",
      title: "确认交付合并至主分支",
      description: "Explicitly merge verified team/integration branch into target main branch.",
      properties: { run_id: { type: "string" } },
      handler: async (args) => {
        const { deliveredSha, snapshot } = await tools.deliver(args);
        return {
          ok: true,
          run_id: snapshot.run.runId,
          delivered_sha: deliveredSha,
          status: snapshot.run.status,
          markdown: `已将集成分支交付至 \`${snapshot.run.sourceBranch}\` (${deliveredSha.slice(0, 8)})。\n\n${summarizeRunSnapshot(snapshot)}`,
          timeline_markdown: snapshot.timelineMarkdown,
        };
      },
    },
    {
      toolName: "ai_team_request_rework",
      title: "审阅 Diff 后提意见打回返工",
      description:
        "Send PR review rework feedback back to a module/developer, reopen run, and trigger fix + re-verification.",
      properties: {
        run_id: { type: "string" },
        feedback: { type: "string" },
        module_id: { type: "string" },
        target_agent: { type: "string" },
        background: { type: "boolean" },
      },
      required: ["feedback"],
      handler: async (args) => {
        const { ticketId, assigneeAgentId, snapshot } = await tools.requestRework({
          ...args,
          auto_drain: args.background !== true,
        });
        return {
          ok: true,
          run_id: snapshot.run.runId,
          ticket_id: ticketId,
          assignee_agent_id: assigneeAgentId,
          markdown: `已创建返工单 \`${ticketId}\` 并派发给 \`${assigneeAgentId}\`。\n\n${summarizeRunSnapshot(snapshot)}`,
          timeline_markdown: snapshot.timelineMarkdown,
        };
      },
    },
  ];

  for (const spec of specs) ctx.tools.register(makeTool(spec));
  return { orchestrator, liveRoom, dispose };
}
