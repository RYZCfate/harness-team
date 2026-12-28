#!/usr/bin/env node
/**
 * Universal zero-dependency `ai-team-mcp` stdio MCP server (JSON-RPC 2.0).
 *
 * Compatible with Claude Code, Codex CLI, Cursor, Windsurf, and headless Linux MCP hosts.
 */

import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

import { dispatchMcpJsonRpc, jsonRpcError, type McpToolDefinition } from "../mcp/index.js";
import {
  ControlToolService,
  LayeredConfigStore,
  TeamOrchestrator,
  summarizeRunSnapshot,
  type RunSnapshot,
} from "../runtime/index.js";

export type ControlToolDef = McpToolDefinition;

export const CONTROL_MCP_TOOLS: readonly ControlToolDef[] = [
  {
    name: "ai_team_list_models",
    description:
      "Discover available models across configured slots, DeepSeek Harness, Claude Code, Codex, and OpenAI-compatible endpoints.",
    inputSchema: { type: "object", properties: { probe_http: { type: "boolean" } } },
  },
  {
    name: "ai_team_get_config",
    description: "Inspect global (~/.ai_team/config.json) and project (.ai_team/profile.json) config.",
    inputSchema: { type: "object", properties: { repo_root: { type: "string" } } },
  },
  {
    name: "ai_team_configure",
    description: "Update AI Team configuration (roles, models, policy, isolation_mode, custom_roles).",
    inputSchema: {
      type: "object",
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
    },
  },
  {
    name: "ai_team_start",
    description:
      "Start an isolated multi-agent engineering run with Git write_guard/sparse isolation, hidden Shadow Verification, and serialized merge gating.",
    inputSchema: {
      type: "object",
      required: ["goal"],
      properties: {
        goal: { type: "string" },
        repo_root: { type: "string" },
        background: { type: "boolean" },
      },
    },
  },
  {
    name: "ai_team_status",
    description: "Inspect live agents, tickets, white-box discussion timeline, and open human decisions.",
    inputSchema: { type: "object", properties: { run_id: { type: "string" } } },
  },
  {
    name: "ai_team_decide",
    description: "Submit human ruling on an open decision card (e.g. approve_plan, reject_plan with guidance).",
    inputSchema: {
      type: "object",
      required: ["decision_id", "option"],
      properties: {
        run_id: { type: "string" },
        decision_id: { type: "string" },
        option: { type: "string" },
        guidance: { type: "string" },
        background: { type: "boolean" },
      },
    },
  },
  {
    name: "ai_team_interject",
    description:
      "Send live human guidance to the whole team or directly to one `target_agent` (keeps sibling contexts clean).",
    inputSchema: {
      type: "object",
      required: ["content"],
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string" },
        target_agent: { type: "string" },
        content: { type: "string" },
      },
    },
  },
  {
    name: "ai_team_inventory",
    description: "Discover host-installed Plugins, MCP servers, and Skills across Claude Code, Codex, and DSH.",
    inputSchema: { type: "object", properties: { repo_root: { type: "string" } } },
  },
  {
    name: "ai_team_agent_control",
    description: "Independently pause, resume, interrupt, wake, or update Skills/MCP/Plugins loadout for a single agent.",
    inputSchema: {
      type: "object",
      required: ["agent_id", "action"],
      properties: {
        run_id: { type: "string" },
        agent_id: { type: "string" },
        action: { type: "string", enum: ["pause", "resume", "interrupt", "wake", "update_loadout"] },
        loadout: { type: "object" },
      },
    },
  },
  {
    name: "ai_team_diff",
    description: "Inspect full pre-delivery net PR diff (`revision_id='summary'`) or a specific verified revision (`v2...`).",
    inputSchema: {
      type: "object",
      required: ["revision_id"],
      properties: {
        run_id: { type: "string" },
        revision_id: { type: "string" },
      },
    },
  },
  {
    name: "ai_team_request_rework",
    description: "Send PR review rework feedback to a module owner to fix, re-verify, and re-merge before delivery.",
    inputSchema: {
      type: "object",
      required: ["feedback"],
      properties: {
        run_id: { type: "string" },
        feedback: { type: "string" },
        module_id: { type: "string" },
        target_agent: { type: "string" },
        background: { type: "boolean" },
      },
    },
  },
  {
    name: "ai_team_control",
    description: "Pause, resume, or stop the active multi-agent run.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        run_id: { type: "string" },
        action: { type: "string", enum: ["pause", "resume", "stop"] },
      },
    },
  },
  {
    name: "ai_team_deliver",
    description: "Merge verified team/integration branch into repository main branch.",
    inputSchema: { type: "object", properties: { run_id: { type: "string" } } },
  },
];

function formatSnapshotResult(snap: RunSnapshot): Record<string, unknown> {
  return {
    ok: true,
    run_id: snap.run.runId,
    status: snap.run.status,
    open_decisions: snap.openDecisions,
    markdown: summarizeRunSnapshot(snap),
    timeline_markdown: snap.timelineMarkdown,
  };
}

export class StdioControlMcpDispatcher {
  private readonly configStore: LayeredConfigStore;
  private readonly orchestrator: TeamOrchestrator;
  private readonly tools: ControlToolService;

  constructor(options?: { configStore?: LayeredConfigStore; orchestrator?: TeamOrchestrator }) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.orchestrator =
      options?.orchestrator ?? new TeamOrchestrator({ configStore: this.configStore });
    this.tools = new ControlToolService(this.orchestrator, this.configStore);
  }

  async close(): Promise<void> {
    await this.orchestrator.closeAll();
  }

  async handleJsonRpc(msg: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const resp = await dispatchMcpJsonRpc(msg, {
      serverName: "ai-team-mcp",
      tools: CONTROL_MCP_TOOLS,
      onToolCall: async (name, args) => {
        try {
          const out = await this.executeTool(name, args);
          const text =
            typeof out.markdown === "string" && out.markdown.trim()
              ? out.markdown
              : JSON.stringify(out, null, 2);
          return { content: [{ type: "text", text }], isError: false };
        } catch (err) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ok: false,
                  error: err instanceof Error ? err.message : String(err),
                }),
              },
            ],
            isError: true,
          };
        }
      },
    });
    return resp as unknown as Record<string, unknown> | null;
  }

  private async executeTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const repoRoot = String(args.repo_root ?? process.cwd());

    switch (name) {
      case "ai_team_list_models":
        return this.tools.listModels(args);
      case "ai_team_get_config":
        return {
          ok: true,
          global: this.configStore.loadGlobalConfig(),
          effective_profile: this.configStore.loadProfile(repoRoot),
        };
      case "ai_team_configure": {
        const scope = args.scope === "project" ? "project" : "global";
        const { repo_root: _r, scope: _s, ...patch } = args;
        return { ok: true, scope, config: this.configStore.applyPatch(patch, { scope, repoRoot }) };
      }
      case "ai_team_start":
        return formatSnapshotResult(
          await this.orchestrator.startRun({
            goal: String(args.goal ?? ""),
            repoRoot,
            autoDrain: args.background !== true,
            startHttpMcp: true,
          }),
        );
      case "ai_team_status":
        return formatSnapshotResult(
          this.orchestrator.getSnapshot(typeof args.run_id === "string" ? args.run_id : undefined),
        );
      case "ai_team_decide":
        return formatSnapshotResult(
          await this.tools.decide({
            run_id: args.run_id,
            decision_id: args.decision_id,
            chosen_option: args.option,
            human_guidance: args.guidance,
            auto_drain: args.background !== true,
          }),
        );
      case "ai_team_interject": {
        const snap = await this.tools.interject(args);
        return {
          ok: true,
          run_id: snap.run.runId,
          markdown: summarizeRunSnapshot(snap),
          timeline_markdown: snap.timelineMarkdown,
        };
      }
      case "ai_team_inventory":
        return { ok: true, ...this.tools.getInventory(args) };
      case "ai_team_agent_control": {
        const res = await this.tools.controlAgent(args);
        return { ...formatSnapshotResult(res.snapshot), agent_id: res.agent_id, action: res.action };
      }
      case "ai_team_diff":
        return await this.tools.getDiff(args);
      case "ai_team_request_rework": {
        const res = await this.tools.requestRework({
          ...args,
          auto_drain: args.background !== true,
        });
        return {
          ...formatSnapshotResult(res.snapshot),
          ticket_id: res.ticketId,
          assignee_agent_id: res.assigneeAgentId,
        };
      }
      case "ai_team_control": {
        const res = await this.tools.controlRun(args);
        return { ...formatSnapshotResult(res.snapshot), action: res.action };
      }
      case "ai_team_deliver": {
        const { deliveredSha, snapshot } = await this.tools.deliver(args);
        return {
          ok: true,
          run_id: snapshot.run.runId,
          delivered_sha: deliveredSha,
          status: snapshot.run.status,
          markdown: `已将集成分支交付至 \`${snapshot.run.sourceBranch}\` (${deliveredSha.slice(0, 8)})。\n\n${summarizeRunSnapshot(snapshot)}`,
          timeline_markdown: snapshot.timelineMarkdown,
        };
      }
      default:
        throw new Error(`Unknown control MCP tool: ${name}`);
    }
  }
}

export async function runStdioMcpServer(configDir?: string): Promise<void> {
  const store = new LayeredConfigStore(configDir);
  const dispatcher = new StdioControlMcpDispatcher({ configStore: store });
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  for await (const rawLine of rl) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify(jsonRpcError(null, -32700, "Parse error"))}\n`);
      continue;
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) continue;
    const response = await dispatcher.handleJsonRpc(parsed as Record<string, unknown>);
    if (response !== null) process.stdout.write(`${JSON.stringify(response)}\n`);
  }

  await dispatcher.close();
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const cfgIdx = process.argv.indexOf("--config-dir");
  const cfgDir = cfgIdx >= 0 ? process.argv[cfgIdx + 1] : process.env.AI_TEAM_CONFIG_DIR;
  void runStdioMcpServer(cfgDir);
}
