#!/usr/bin/env node
/**
 * Native Codex App Plugin MCP Server (`harness-team`).
 *
 * Exposes orchestration tools + OpenAI MCP Extensions UI entrypoints (`global` sidebar & `thread`
 * panel) + `ui://harness-team/room.html` MCP App resource + real-time `notifications/progress`.
 */

import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

import { collectModelCatalog } from "../adapters/index.js";
import {
  LayeredConfigStore,
  TeamOrchestrator,
  discoverHostInventory,
  type LiveUpdateEvent,
  type RunSnapshot,
} from "../runtime/index.js";
import {
  driveElicitationCheckpoints,
  type ClientRequestFn,
} from "./elicitation-flow.js";
import { LocalConsoleServer } from "./local-console-server.js";
import { renderCodexLiveRoomHtml } from "./mcp-app-ui.js";
import {
  RunProgressNarrator,
  isKeyDiscussionMessage,
} from "./progress-narrator.js";
import {
  CODEX_PLUGIN_TOOLS,
  CODEX_UI_MIME_TYPE,
  CODEX_UI_RESOURCE_URI,
} from "./tool-defs.js";

export type NotificationSink = (notification: Record<string, unknown>) => void;

function summarizeSnapshot(snap: RunSnapshot): string {
  const { run, agents, tickets, openDecisions, revisions, threads } = snap;
  const latestRev = revisions.length > 0 ? revisions[revisions.length - 1]!.revId : 0;
  const roleMap: Record<string, string> = {
    architect: "架构师",
    developer: "开发",
    dev: "开发",
    qa: "测试 QA",
    reviewer: "审查",
  };
  const stateMap: Record<string, string> = {
    Working: "进行中",
    Waiting: "等待协作",
    Idle: "待命",
    Blocked_Human: "等待拍板",
    Done: "已完成",
    Error: "异常",
  };

  const lines: string[] = [
    `### AI Team 进展简报`,
    `- **目标**：${run.goal}`,
    `- **当前进展**：${run.status} · 集成分支 \`${run.integrationBranch}\`（已通过验收 **${revisions.length}** 个版本${latestRev > 0 ? `，最新 v${latestRev}` : ""}）`,
  ];

  if (agents.length > 0) {
    lines.push(
      `- **成员概况**：${agents
        .map((a) => `${roleMap[a.role] ?? a.role}(${a.moduleId ?? a.agentId})：${stateMap[a.state] ?? a.state}`)
        .join("；")}`,
    );
  }
  if (tickets.length > 0) {
    const merged = tickets.filter(
      (t) => t.state === "Merged" || t.state === "Auto_Closed_Stale",
    ).length;
    lines.push(`- **任务完成度**：${merged} / ${tickets.length} 项任务已验收合入`);
  }

  if (openDecisions.length > 0) {
    lines.push("", "#### 等待你拍板");
    for (const d of openDecisions) {
      lines.push(`- **${d.title}**（可选：${d.options.join(" / ")}）\n  ${d.summary}`);
    }
  }

  const allMsgs = threads.flatMap((t) => t.messages);
  const keyMsgs = allMsgs.filter((m) => isKeyDiscussionMessage(m));
  const routineCount = allMsgs.length - keyMsgs.length;
  if (keyMsgs.length > 0 || routineCount > 0) {
    lines.push("", "#### 内部讨论要点");
    for (const m of keyMsgs.slice(-5)) {
      const to = m.recipientId ? ` → ${m.recipientId}` : "";
      lines.push(`- **${m.senderId}${to}**：${m.content.replace(/\s+/g, " ").slice(0, 180)}`);
    }
    if (routineCount > 0) {
      lines.push(`- *另有 ${routineCount} 条常规进度同步已自动概括省略（可在协作简报面板展开查看）。*`);
    }
  }

  return lines.join("\n");
}

export class CodexPluginMcpServer {
  private readonly configStore: LayeredConfigStore;
  private readonly orchestrator: TeamOrchestrator;
  private readonly notify: NotificationSink;
  private readonly requestClient?: ClientRequestFn;
  private readonly enableDesktopNotify: boolean;
  private clientSupportsElicitation = false;
  private consoleServer: LocalConsoleServer | null = null;

  constructor(options?: {
    configStore?: LayeredConfigStore;
    orchestrator?: TeamOrchestrator;
    onNotification?: NotificationSink;
    requestClient?: ClientRequestFn;
    enableDesktopNotify?: boolean;
  }) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.orchestrator =
      options?.orchestrator ?? new TeamOrchestrator({ configStore: this.configStore });
    this.notify = options?.onNotification ?? (() => {});
    this.requestClient = options?.requestClient;
    this.enableDesktopNotify = options?.enableDesktopNotify ?? true;
  }

  get supportsClientElicitation(): boolean {
    return this.clientSupportsElicitation;
  }

  get consoleUrl(): string | null {
    return this.consoleServer?.url ?? null;
  }

  async startLocalConsole(preferredPort?: number): Promise<string> {
    if (!this.consoleServer) {
      this.consoleServer = new LocalConsoleServer(this, preferredPort);
    }
    return this.consoleServer.start();
  }

  async close(): Promise<void> {
    if (this.consoleServer) {
      await this.consoleServer.stop();
      this.consoleServer = null;
    }
    await this.orchestrator.closeAll();
  }

  private emitProgress(
    progressToken: string | number | undefined,
    progress: number,
    message: string,
  ): void {
    if (progressToken === undefined || progressToken === null) return;
    this.notify({
      jsonrpc: "2.0",
      method: "notifications/progress",
      params: { progressToken, progress, message },
    });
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
      const caps =
        typeof params.capabilities === "object" && params.capabilities !== null
          ? (params.capabilities as Record<string, unknown>)
          : {};
      this.clientSupportsElicitation = Boolean(caps.elicitation);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: String(params.protocolVersion ?? "2025-03-26"),
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false },
          },
          serverInfo: {
            name: "harness-team",
            title: "AI Team 协作室",
            version: "2.0.0",
          },
        },
      };
    }

    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: CODEX_PLUGIN_TOOLS } };
    }

    if (method === "resources/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          resources: [
            {
              uri: CODEX_UI_RESOURCE_URI,
              name: "AI Team 协作室与设置面板",
              description: "Interactive Live Collaboration Room, Git Diff inspector, and Role/Model Settings",
              mimeType: CODEX_UI_MIME_TYPE,
            },
          ],
        },
      };
    }

    if (method === "resources/read") {
      const uri = String(params.uri ?? "");
      if (uri !== CODEX_UI_RESOURCE_URI) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown resource URI: ${uri}` },
        };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: {
          contents: [
            {
              uri: CODEX_UI_RESOURCE_URI,
              mimeType: CODEX_UI_MIME_TYPE,
              text: renderCodexLiveRoomHtml(),
            },
          ],
        },
      };
    }

    if (method === "tools/call") {
      const toolName = String(params.name ?? "");
      const args =
        typeof params.arguments === "object" && params.arguments !== null
          ? (params.arguments as Record<string, unknown>)
          : {};
      const meta =
        typeof params._meta === "object" && params._meta !== null
          ? (params._meta as Record<string, unknown>)
          : {};
      const rawToken = meta.progressToken;
      const progressToken =
        typeof rawToken === "string" || typeof rawToken === "number" ? rawToken : undefined;

      try {
        const { text, structured } = await this.dispatchTool(toolName, args, progressToken);
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text }],
            structuredContent: structured,
            isError: false,
          },
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: `Error: ${message}` }],
            structuredContent: { ok: false, error: message },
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

  private async dispatchTool(
    toolName: string,
    args: Record<string, unknown>,
    progressToken?: string | number,
  ): Promise<{ text: string; structured: Record<string, unknown> }> {
    const narrator = new RunProgressNarrator();
    if (this.orchestrator.getLatestRunId()) {
      try {
        narrator.seed(this.orchestrator.getSnapshot());
      } catch {
        // Ignore if latest run closed.
      }
    }
    let progressSeq = 0;
    const emitNarrated = (message: string): void => {
      progressSeq += 1;
      this.emitProgress(progressToken, progressSeq, message);
    };
    const unsub =
      progressToken !== undefined
        ? this.orchestrator.subscribe((ev: LiveUpdateEvent) => {
            for (const item of narrator.narrate(ev)) {
              progressSeq = Math.max(progressSeq + 1, item.progress);
              this.emitProgress(progressToken, progressSeq, item.message);
            }
          })
        : () => {};

    try {
      if (toolName === "ai_team_open_room" || toolName === "ai_team_status") {
        const runId = args.run_id ? String(args.run_id) : undefined;
        const baseUrl = this.consoleUrl;
        const settingsUrl = baseUrl ? `${baseUrl}/?tab=settings` : null;
        const roomUrl = baseUrl ? `${baseUrl}/?tab=room` : null;
        const urlBanner = settingsUrl
          ? `\n\n- **可视化团队与模块配置页**: ${settingsUrl}\n- **实时协作室**: ${roomUrl}`
          : "";
        if (!runId && !this.orchestrator.getLatestRunId()) {
          return {
            text: `AI Team 团队配置与协作室已就绪，当前暂无活跃运行任务。${urlBanner}`,
            structured: {
              ok: true,
              active: false,
              snapshot: null,
              runs: [],
              console_url: baseUrl,
              settings_url: settingsUrl,
              room_url: roomUrl,
            },
          };
        }
        const snap = this.orchestrator.getSnapshot(runId);
        return {
          text: `${summarizeSnapshot(snap)}${urlBanner}`,
          structured: {
            ok: true,
            active: true,
            snapshot: snap,
            runs: this.orchestrator.listRunIds(),
            console_url: baseUrl,
            settings_url: settingsUrl,
            room_url: roomUrl,
          },
        };
      }

      if (toolName === "ai_team_list_models") {
        const cfg = this.configStore.loadGlobalConfig();
        const catalog = await collectModelCatalog({
          slots: cfg.slots,
          probeHttp: Boolean(args.probe_http),
        });
        const lines = catalog.entries.map(
          (e) => `- \`${e.slot_id}\` — ${e.model_name} (${e.platform}${e.runnable ? "" : ", 不可执行"})`,
        );
        return {
          text: `### 可用模型列表 (${catalog.entries.length})\n${lines.join("\n")}`,
          structured: { ok: true, ...catalog },
        };
      }

      if (toolName === "ai_team_get_config") {
        const repoRoot = args.repo_root ? String(args.repo_root) : undefined;
        const globalCfg = this.configStore.loadGlobalConfig();
        const effectiveProfile = this.configStore.loadProfile(repoRoot);
        const structured = {
          ok: true,
          global_path: this.configStore.globalConfigPath,
          global: globalCfg,
          effective_profile: effectiveProfile,
        };
        return { text: JSON.stringify(structured, null, 2), structured };
      }

      if (toolName === "ai_team_configure") {
        const scope = args.scope === "project" ? "project" : "global";
        const repoRoot = args.repo_root ? String(args.repo_root) : undefined;
        const patch: Record<string, unknown> = {};
        for (const k of [
          "roles",
          "models",
          "policy",
          "custom_roles",
          "custom_api_slots",
          "mcp_registry",
          "role_loadouts",
        ]) {
          if (args[k] !== undefined) patch[k] = args[k];
        }
        const saved = this.configStore.applyPatch(patch, { scope, repoRoot });
        const effectiveProfile = this.configStore.loadProfile(repoRoot);
        return {
          text: `已更新 AI Team 配置 (scope=${scope})。默认模型: \`${effectiveProfile.models.default_slot_id}\`，隔离模式: \`${effectiveProfile.policy.isolation_mode}\`。`,
          structured: { ok: true, scope, global: saved, config: saved, effective_profile: effectiveProfile },
        };
      }

      if (toolName === "ai_team_inventory") {
        const repoRoot = args.repo_root ? String(args.repo_root) : undefined;
        const profile = this.configStore.loadProfile(repoRoot);
        const inv = discoverHostInventory({ repoRoot, registeredMcps: profile.mcp_registry });
        return {
          text: `发现 ${inv.plugins.length} 个 Codex 插件、${inv.skills.length} 个 Skills 与 ${inv.mcpServers.length} 个 MCP 服务。`,
          structured: { ok: true, ...inv },
        };
      }

      if (toolName === "ai_team_start") {
        const goal = String(args.goal ?? "").trim();
        if (!goal) throw new Error("`goal` is required");
        const repoRoot = path.resolve(String(args.repo_root ?? process.cwd()));
        const background = args.background === true;
        emitNarrated(`🏗️ 正在初始化隔离工作区与 AI 团队: ${goal}`);
        const initialSnap = await this.orchestrator.startRun({
          goal,
          repoRoot,
          autoDrain: !background,
          runInBackground: background,
          startHttpMcp: true,
        });
        const flow = background
          ? { snapshot: initialSnap, elicitedDecisions: 0 }
          : await driveElicitationCheckpoints({
              orchestrator: this.orchestrator,
              initialSnapshot: initialSnap,
              clientSupportsElicitation: this.clientSupportsElicitation,
              requestClient: this.requestClient,
              enableDesktopNotify: this.enableDesktopNotify,
              onProgress: emitNarrated,
            });
        const baseUrl = this.consoleUrl;
        const urlNote = baseUrl ? `\n\n- 实时协作室: ${baseUrl}/?tab=room` : "";
        return {
          text: `${summarizeSnapshot(flow.snapshot)}${urlNote}`,
          structured: {
            ok: true,
            run_id: flow.snapshot.run.runId,
            elicited_decisions: flow.elicitedDecisions,
            delivered: flow.delivered ?? null,
            console_url: baseUrl,
            room_url: baseUrl ? `${baseUrl}/?tab=room` : null,
            snapshot: flow.snapshot,
          },
        };
      }

      if (toolName === "ai_team_decide") {
        const background = args.background === true;
        emitNarrated(`👍 正在应用你的裁决 (${String(args.option ?? "")}) 并唤醒团队...`);
        const initialSnap = await this.orchestrator.resolveDecision({
          runId: args.run_id ? String(args.run_id) : undefined,
          decisionId: String(args.decision_id ?? ""),
          chosenOption: String(args.option ?? ""),
          humanGuidance: args.guidance ? String(args.guidance) : null,
          autoDrain: !background,
        });
        const flow = background
          ? { snapshot: initialSnap, elicitedDecisions: 0 }
          : await driveElicitationCheckpoints({
              orchestrator: this.orchestrator,
              initialSnapshot: initialSnap,
              clientSupportsElicitation: this.clientSupportsElicitation,
              requestClient: this.requestClient,
              enableDesktopNotify: this.enableDesktopNotify,
              onProgress: emitNarrated,
            });
        return {
          text: summarizeSnapshot(flow.snapshot),
          structured: {
            ok: true,
            elicited_decisions: flow.elicitedDecisions,
            delivered: flow.delivered ?? null,
            snapshot: flow.snapshot,
          },
        };
      }

      if (toolName === "ai_team_interject") {
        const snap = await this.orchestrator.interjectHuman({
          runId: args.run_id ? String(args.run_id) : undefined,
          threadId: String(args.thread_id ?? ""),
          content: String(args.content ?? ""),
        });
        return {
          text: summarizeSnapshot(snap),
          structured: { ok: true, snapshot: snap },
        };
      }

      if (toolName === "ai_team_diff") {
        const rawRev = String(args.revision_id ?? "").trim().replace(/^v/i, "");
        const revNum = Number(rawRev);
        if (!Number.isInteger(revNum) || revNum <= 0) {
          throw new Error("`revision_id` must be a positive revision number (e.g. `1` or `v1`)");
        }
        const session = this.orchestrator.getSession(args.run_id ? String(args.run_id) : undefined);
        const diff = await this.orchestrator.getRevisionDiff(session.runId, revNum);
        return {
          text: `### Revision \`v${revNum}\` Diff\n\`\`\`diff\n${diff || "(empty diff)"}\n\`\`\``,
          structured: { ok: true, revision_id: `v${revNum}`, rev_id: revNum, diff },
        };
      }

      if (toolName === "ai_team_control") {
        const action = String(args.action ?? "");
        const runId = args.run_id ? String(args.run_id) : undefined;
        let snap: RunSnapshot;
        if (action === "pause") snap = await this.orchestrator.pauseRun(runId);
        else if (action === "resume") snap = await this.orchestrator.resumeRun(runId, true);
        else if (action === "stop") snap = await this.orchestrator.stopRun(runId);
        else throw new Error(`Unsupported control action: ${action}`);
        return {
          text: summarizeSnapshot(snap),
          structured: { ok: true, action, snapshot: snap },
        };
      }

      if (toolName === "ai_team_deliver") {
        const { deliveredSha, snapshot } = await this.orchestrator.deliverToMain(
          args.run_id ? String(args.run_id) : undefined,
        );
        return {
          text: `已将集成分支交付至 \`${snapshot.run.sourceBranch}\` (${deliveredSha.slice(0, 8)})。\n\n${summarizeSnapshot(snapshot)}`,
          structured: { ok: true, delivered_sha: deliveredSha, target_branch: snapshot.run.sourceBranch, snapshot },
        };
      }

      throw new Error(`Unknown tool: ${toolName}`);
    } finally {
      unsub();
    }
  }
}

export async function runCodexPluginMcpServer(configDir?: string): Promise<void> {
  const store = new LayeredConfigStore(configDir);
  let nextClientReqId = 1;
  const pendingClientReqs = new Map<
    string,
    {
      resolve: (v: Record<string, unknown>) => void;
      reject: (e: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  const requestClient: ClientRequestFn = (method, params, timeoutMs = 300_000) => {
    const id = `ai-team-req-${nextClientReqId++}`;
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingClientReqs.delete(id);
        reject(new Error(`Client request timeout: ${method}`));
      }, timeoutMs);
      pendingClientReqs.set(id, { resolve, reject, timer });
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  };

  const server = new CodexPluginMcpServer({
    configStore: store,
    onNotification: (notif) => {
      process.stdout.write(`${JSON.stringify(notif)}\n`);
    },
    requestClient,
  });
  await server.startLocalConsole().catch(() => {
    // Non-fatal if loopback port cannot bind in a restricted sandbox.
  });

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  const inflight = new Set<Promise<void>>();

  await new Promise<void>((resolve) => {
    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        process.stdout.write(
          `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`,
        );
        return;
      }

      // Bidirectional JSON-RPC: correlate client response to server->client `elicitation/create`
      const hasId = parsed.id !== undefined && parsed.id !== null;
      const hasMethod = typeof parsed.method === "string" && parsed.method.length > 0;
      if (hasId && !hasMethod) {
        const key = String(parsed.id);
        const pending = pendingClientReqs.get(key);
        if (pending) {
          pendingClientReqs.delete(key);
          clearTimeout(pending.timer);
          if (parsed.error && typeof parsed.error === "object") {
            pending.reject(new Error(String((parsed.error as Record<string, unknown>).message ?? "Client error")));
          } else {
            pending.resolve(
              typeof parsed.result === "object" && parsed.result !== null
                ? (parsed.result as Record<string, unknown>)
                : {},
            );
          }
        }
        return;
      }

      const task = server
        .handleJsonRpc(parsed)
        .then((resp) => {
          if (resp) {
            process.stdout.write(`${JSON.stringify(resp)}\n`);
          }
        })
        .catch((err) => {
          if (hasId) {
            process.stdout.write(
              `${JSON.stringify({ jsonrpc: "2.0", id: parsed.id, error: { code: -32603, message: String(err) } })}\n`,
            );
          }
        })
        .finally(() => {
          inflight.delete(task);
        });
      inflight.add(task);
    });

    rl.once("close", () => {
      void Promise.allSettled([...inflight]).then(() => resolve());
    });
  });

  for (const [k, p] of pendingClientReqs) {
    clearTimeout(p.timer);
    p.reject(new Error("MCP stdin closed"));
    pendingClientReqs.delete(k);
  }
  await server.close();
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runCodexPluginMcpServer(process.env.AI_TEAM_CONFIG_DIR).catch((err) => {
    process.stderr.write(`Codex plugin MCP fatal error: ${String(err)}\n`);
    process.exitCode = 1;
  });
}
