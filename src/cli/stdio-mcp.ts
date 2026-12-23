#!/usr/bin/env node
/**
 * Universal zero-dependency `ai-team-mcp` stdio MCP server (JSON-RPC 2.0).
 *
 * Compatible with Claude Code, Codex CLI, Cursor, Windsurf, and headless Linux MCP hosts.
 */

import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

import { collectModelCatalog } from "../adapters/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../runtime/index.js";

export interface ControlToolDef {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

export const CONTROL_MCP_TOOLS: readonly ControlToolDef[] = [
  {
    name: "ai_team_list_models",
    description:
      "Discover available models across configured slots, DeepSeek Harness, Claude Code, Codex, and OpenAI-compatible endpoints.",
    inputSchema: {
      type: "object",
      properties: { probe_http: { type: "boolean" } },
    },
  },
  {
    name: "ai_team_get_config",
    description: "Inspect global (~/.ai_team/config.json) and project (.ai_team/profile.json) config.",
    inputSchema: {
      type: "object",
      properties: { repo_root: { type: "string" } },
    },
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
    inputSchema: {
      type: "object",
      properties: { run_id: { type: "string" } },
    },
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
    description: "Inject human guidance into an active multi-agent discussion thread.",
    inputSchema: {
      type: "object",
      required: ["thread_id", "content"],
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string" },
        content: { type: "string" },
      },
    },
  },
  {
    name: "ai_team_deliver",
    description: "Merge verified team/integration branch into repository main branch.",
    inputSchema: {
      type: "object",
      properties: { run_id: { type: "string" } },
    },
  },
];

export class StdioControlMcpDispatcher {
  private readonly configStore: LayeredConfigStore;
  private readonly orchestrator: TeamOrchestrator;

  constructor(options?: { configStore?: LayeredConfigStore; orchestrator?: TeamOrchestrator }) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.orchestrator = options?.orchestrator ?? new TeamOrchestrator({ configStore: this.configStore });
  }

  async close(): Promise<void> {
    await this.orchestrator.closeAll();
  }

  async handleJsonRpc(msg: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const id = msg.id ?? null;
    const method = String(msg.method ?? "");
    const params =
      typeof msg.params === "object" && msg.params !== null
        ? (msg.params as Record<string, unknown>)
        : {};

    if (id === null && method.startsWith("notifications/")) {
      return null;
    }

    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: String(params.protocolVersion ?? "2025-03-26"),
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "ai-team-mcp", version: "2.0.0" },
        },
      };
    }

    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: CONTROL_MCP_TOOLS } };
    }

    if (method === "tools/call") {
      const name = String(params.name ?? "");
      const args =
        typeof params.arguments === "object" && params.arguments !== null
          ? (params.arguments as Record<string, unknown>)
          : {};
      try {
        const out = await this.executeTool(name, args);
        const text =
          typeof out.markdown === "string" && out.markdown.trim()
            ? out.markdown
            : JSON.stringify(out, null, 2);
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text }], isError: false },
        };
      } catch (err) {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
              },
            ],
            isError: true,
          },
        };
      }
    }

    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  }

  private async executeTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const repoRoot = String(args.repo_root ?? process.cwd());

    switch (name) {
      case "ai_team_list_models": {
        const cfg = this.configStore.loadGlobalConfig();
        const snap = await collectModelCatalog({
          slots: cfg.slots,
          probeHttp: Boolean(args.probe_http),
        });
        return { ok: true, ...snap };
      }
      case "ai_team_get_config": {
        return {
          ok: true,
          global: this.configStore.loadGlobalConfig(),
          effective_profile: this.configStore.loadProfile(repoRoot),
        };
      }
      case "ai_team_configure": {
        const scope = args.scope === "project" ? "project" : "global";
        const { repo_root: _r, scope: _s, ...patch } = args;
        const saved = this.configStore.applyPatch(patch, { scope, repoRoot });
        return { ok: true, scope, config: saved };
      }
      case "ai_team_start": {
        const snap = await this.orchestrator.startRun({
          goal: String(args.goal ?? ""),
          repoRoot,
          autoDrain: args.background !== true,
        });
        return {
          ok: true,
          run_id: snap.run.runId,
          status: snap.run.status,
          open_decisions: snap.openDecisions,
          markdown: snap.timelineMarkdown,
        };
      }
      case "ai_team_status": {
        const snap = this.orchestrator.getSnapshot(
          typeof args.run_id === "string" ? args.run_id : undefined,
        );
        return {
          ok: true,
          run_id: snap.run.runId,
          status: snap.run.status,
          open_decisions: snap.openDecisions,
          markdown: snap.timelineMarkdown,
        };
      }
      case "ai_team_decide": {
        const snap = await this.orchestrator.resolveDecision({
          runId: typeof args.run_id === "string" ? args.run_id : undefined,
          decisionId: String(args.decision_id ?? ""),
          chosenOption: String(args.option ?? ""),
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
      }
      case "ai_team_interject": {
        const snap = await this.orchestrator.interjectHuman({
          runId: typeof args.run_id === "string" ? args.run_id : undefined,
          threadId: String(args.thread_id ?? ""),
          content: String(args.content ?? ""),
        });
        return { ok: true, run_id: snap.run.runId, markdown: snap.timelineMarkdown };
      }
      case "ai_team_deliver": {
        const { deliveredSha, snapshot } = await this.orchestrator.deliverToMain(
          typeof args.run_id === "string" ? args.run_id : undefined,
        );
        return {
          ok: true,
          run_id: snapshot.run.runId,
          delivered_sha: deliveredSha,
          status: snapshot.run.status,
          markdown: snapshot.timelineMarkdown,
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
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`,
      );
      continue;
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) continue;
    const response = await dispatcher.handleJsonRpc(parsed as Record<string, unknown>);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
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
