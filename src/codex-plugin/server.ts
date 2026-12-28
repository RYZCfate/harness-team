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

import { dispatchMcpJsonRpc, jsonRpcError, jsonRpcResult } from "../mcp/index.js";
import {
  ControlToolService,
  LayeredConfigStore,
  TeamOrchestrator,
  formatDecisionOption,
  summarizeConfigProfile,
  summarizeInventory,
  summarizeRunSnapshot,
  type HostInventory,
  type LiveUpdateEvent,
  type RunSnapshot,
} from "../runtime/index.js";
import { driveElicitationCheckpoints, type ClientRequestFn } from "./elicitation-flow.js";
import { LocalConsoleServer } from "./local-console-server.js";
import { renderCodexLiveRoomHtml } from "./mcp-app-ui.js";
import { RunProgressNarrator } from "./progress-narrator.js";
import {
  CODEX_PLUGIN_TOOLS,
  CODEX_UI_MIME_TYPE,
  CODEX_UI_RESOURCE_URI,
} from "./tool-defs.js";

export type NotificationSink = (notification: Record<string, unknown>) => void;

export class CodexPluginMcpServer {
  private readonly configStore: LayeredConfigStore;
  private readonly orchestrator: TeamOrchestrator;
  private readonly tools: ControlToolService;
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
    this.tools = new ControlToolService(this.orchestrator, this.configStore);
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

  subscribeLive(listener: (update: LiveUpdateEvent) => void): () => void {
    return this.orchestrator.subscribe(listener);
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
    const method = String(msg.method ?? "");
    const id = msg.id ?? null;
    const params =
      typeof msg.params === "object" && msg.params !== null
        ? (msg.params as Record<string, unknown>)
        : {};

    if (method === "initialize") {
      const caps =
        typeof params.capabilities === "object" && params.capabilities !== null
          ? (params.capabilities as Record<string, unknown>)
          : {};
      this.clientSupportsElicitation = Boolean(caps.elicitation);
      return jsonRpcResult(id, {
        protocolVersion: String(params.protocolVersion ?? "2025-03-26"),
        capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
        serverInfo: { name: "harness-team", title: "AI Team 协作室", version: "2.4.0" },
      }) as unknown as Record<string, unknown>;
    }

    const resp = await dispatchMcpJsonRpc(msg, {
      serverName: "harness-team",
      tools: CODEX_PLUGIN_TOOLS,
      onToolCall: async (toolName, args, callParams) => {
        const meta =
          typeof callParams._meta === "object" && callParams._meta !== null
            ? (callParams._meta as Record<string, unknown>)
            : {};
        const rawToken = meta.progressToken;
        const progressToken =
          typeof rawToken === "string" || typeof rawToken === "number" ? rawToken : undefined;
        try {
          const { text, structured } = await this.dispatchTool(toolName, args, progressToken);
          return { content: [{ type: "text", text }], structuredContent: structured, isError: false };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            content: [{ type: "text", text: `Error: ${message}` }],
            structuredContent: { ok: false, error: message },
            isError: true,
          };
        }
      },
      onCustomMethod: async (m, p, reqId) => {
        if (m === "resources/list") {
          return jsonRpcResult(reqId, {
            resources: [
              {
                uri: CODEX_UI_RESOURCE_URI,
                name: "AI Team 协作室与设置面板",
                description:
                  "Interactive Live Collaboration Room, Git Diff inspector, and Role/Model Settings",
                mimeType: CODEX_UI_MIME_TYPE,
              },
            ],
          });
        }
        if (m === "resources/read") {
          const uri = String(p.uri ?? "");
          if (uri !== CODEX_UI_RESOURCE_URI) {
            return jsonRpcError(reqId, -32602, `Unknown resource URI: ${uri}`);
          }
          return jsonRpcResult(reqId, {
            contents: [
              {
                uri: CODEX_UI_RESOURCE_URI,
                mimeType: CODEX_UI_MIME_TYPE,
                text: renderCodexLiveRoomHtml(),
              },
            ],
          });
        }
        return undefined;
      },
    });
    return resp as unknown as Record<string, unknown> | null;
  }

  private async runCheckpointFlow(
    initialSnap: RunSnapshot,
    background: boolean,
    emitNarrated: (message: string) => void,
  ) {
    return background
      ? { snapshot: initialSnap, elicitedDecisions: 0, delivered: undefined }
      : driveElicitationCheckpoints({
          orchestrator: this.orchestrator,
          initialSnapshot: initialSnap,
          clientSupportsElicitation: this.clientSupportsElicitation,
          requestClient: this.requestClient,
          enableDesktopNotify: this.enableDesktopNotify,
          onProgress: emitNarrated,
        });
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
      switch (toolName) {
        case "ai_team_open_room":
        case "ai_team_status": {
          const baseUrl = this.consoleUrl;
          const settingsUrl = baseUrl ? `${baseUrl}/?tab=settings` : null;
          const roomUrl = baseUrl ? `${baseUrl}/?tab=room` : null;
          const urlBanner = settingsUrl
            ? `\n\n- **可视化团队与模块配置页**: ${settingsUrl}\n- **实时协作室**: ${roomUrl}`
            : "";
          const snap = this.tools.getStatus(args);
          if (!snap) {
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
          return {
            text: `${summarizeRunSnapshot(snap)}${urlBanner}`,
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

        case "ai_team_list_models": {
          const catalog = await this.tools.listModels(args);
          const entries = catalog.entries as { slot_id: string; model_name: string; platform: string; runnable: boolean }[];
          const lines = entries.map(
            (e) => `- \`${e.slot_id}\` — ${e.model_name} (${e.platform}${e.runnable ? "" : ", 不可执行"})`,
          );
          return {
            text: `### 可用模型列表 (${entries.length})\n${lines.join("\n")}`,
            structured: catalog,
          };
        }

        case "ai_team_get_config": {
          const repoRoot = args.repo_root ? String(args.repo_root) : undefined;
          const effectiveProfile = this.configStore.loadProfile(repoRoot);
          const structured = {
            ok: true,
            global_path: this.configStore.globalConfigPath,
            global: this.configStore.loadGlobalConfig(),
            effective_profile: effectiveProfile,
          };
          return {
            text: summarizeConfigProfile(effectiveProfile, this.configStore.globalConfigPath),
            structured,
          };
        }

        case "ai_team_configure": {
          const res = this.tools.configure(args);
          const repoRoot = args.repo_root ? String(args.repo_root) : undefined;
          const effectiveProfile = this.configStore.loadProfile(repoRoot);
          const saved = { profile: res.profile, slots: res.slots };
          return {
            text: `已保存 AI Team 配置（${res.scope === "project" ? "当前项目" : "全局默认"}）。\n\n${summarizeConfigProfile(effectiveProfile)}`,
            structured: {
              ok: true,
              scope: res.scope,
              global: saved,
              config: saved,
              effective_profile: effectiveProfile,
            },
          };
        }

        case "ai_team_inventory": {
          const inv = this.tools.getInventory(args);
          return {
            text: summarizeInventory(inv as unknown as HostInventory),
            structured: inv,
          };
        }

        case "ai_team_start": {
          const goal = String(args.goal ?? "").trim();
          if (!goal) throw new Error("`goal` is required");
          const background = args.background === true;
          emitNarrated(`🏗️ 正在初始化隔离工作区与 AI 团队: ${goal}`);
          const initialSnap = await this.orchestrator.startRun({
            goal,
            repoRoot: path.resolve(String(args.repo_root ?? process.cwd())),
            verificationCommand:
              typeof args.verification_command === "string" && args.verification_command.trim()
                ? args.verification_command.trim()
                : undefined,
            autoDrain: !background,
            runInBackground: background,
            startHttpMcp: true,
          });
          const flow = await this.runCheckpointFlow(initialSnap, background, emitNarrated);
          const baseUrl = this.consoleUrl;
          const urlNote = baseUrl ? `\n\n- 实时协作室: ${baseUrl}/?tab=room` : "";
          return {
            text: `${summarizeRunSnapshot(flow.snapshot)}${urlNote}`,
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

        case "ai_team_decide": {
          const background = args.background === true;
          const optRaw = String(args.option ?? "");
          emitNarrated(`👍 正在应用你的裁决（${formatDecisionOption(optRaw)}）并唤醒团队...`);
          const rawModOverrides =
            typeof args.module_overrides === "object" && args.module_overrides !== null
              ? (args.module_overrides as Record<string, number>)
              : undefined;
          const initialSnap = await this.orchestrator.resolveDecision({
            runId: args.run_id ? String(args.run_id) : undefined,
            decisionId: String(args.decision_id ?? ""),
            chosenOption: optRaw,
            humanGuidance: args.guidance ? String(args.guidance) : null,
            moduleOverrides: rawModOverrides,
            verificationCommand:
              typeof args.verification_command === "string" ? args.verification_command : null,
            autoDrain: !background,
          });
          const flow = await this.runCheckpointFlow(initialSnap, background, emitNarrated);
          return {
            text: summarizeRunSnapshot(flow.snapshot),
            structured: {
              ok: true,
              elicited_decisions: flow.elicitedDecisions,
              delivered: flow.delivered ?? null,
              snapshot: flow.snapshot,
            },
          };
        }

        case "ai_team_interject": {
          const snap = await this.tools.interject(args);
          return { text: summarizeRunSnapshot(snap), structured: { ok: true, snapshot: snap } };
        }

        case "ai_team_diff": {
          const rawRev = String(args.revision_id ?? "").trim();
          const session = this.orchestrator.getSession(args.run_id ? String(args.run_id) : undefined);
          if (rawRev === "summary" || rawRev === "all" || rawRev === "delivery") {
            const sum = await this.orchestrator.getDeliverySummaryDiff(session.runId);
            const header = `### 交付总览 Diff（\`${sum.targetBranch}...${sum.integrationBranch}\` · ${sum.filesChanged.length} 个文件，+${sum.insertions} / -${sum.deletions}）`;
            return {
              text: `${header}\n\`\`\`diff\n${sum.diff || "(无代码文本差异)"}\n\`\`\``,
              structured: {
                ok: true,
                revision_id: "summary",
                target_branch: sum.targetBranch,
                integration_branch: sum.integrationBranch,
                files_changed: sum.filesChanged,
                insertions: sum.insertions,
                deletions: sum.deletions,
                stat: sum.statText,
                diff: sum.diff,
              },
            };
          }
          const revNum = Number(rawRev.replace(/^v/i, ""));
          if (!Number.isInteger(revNum) || revNum <= 0) {
            throw new Error(
              "`revision_id` must be `summary` or a positive revision number (e.g. `2` or `v2`)",
            );
          }
          const diff = await this.orchestrator.getRevisionDiff(session.runId, revNum);
          return {
            text: `### Revision \`v${revNum}\` Diff\n\`\`\`diff\n${diff || "(empty diff)"}\n\`\`\``,
            structured: { ok: true, revision_id: `v${revNum}`, rev_id: revNum, diff },
          };
        }

        case "ai_team_control": {
          const { action, snapshot } = await this.tools.controlRun(args);
          return { text: summarizeRunSnapshot(snapshot), structured: { ok: true, action, snapshot } };
        }

        case "ai_team_agent_control": {
          const action = String(args.action ?? "").trim();
          if (action === "update_loadout") {
            const { agent_id, snapshot } = this.tools.updateAgentLoadout(args);
            return {
              text: `已更新成员 \`${agent_id}\` 的独立装备（Skills / MCP / 插件），下轮立即生效。`,
              structured: { ok: true, agent_id, action, snapshot },
            };
          }
          const { agent_id, snapshot } = await this.tools.controlAgent(args);
          const actionLabels: Record<string, string> = {
            pause: "已暂停",
            resume: "已恢复",
            interrupt: "已打断本轮执行",
            wake: "已唤醒",
          };
          return {
            text: `成员 \`${agent_id}\` ${actionLabels[action] ?? action}。\n\n${summarizeRunSnapshot(snapshot)}`,
            structured: { ok: true, agent_id, action, snapshot },
          };
        }

        case "ai_team_deliver": {
          const { deliveredSha, snapshot } = await this.tools.deliver(args);
          return {
            text: `已将集成分支交付至 \`${snapshot.run.sourceBranch}\` (${deliveredSha.slice(0, 8)})。\n\n${summarizeRunSnapshot(snapshot)}`,
            structured: {
              ok: true,
              delivered_sha: deliveredSha,
              target_branch: snapshot.run.sourceBranch,
              snapshot,
            },
          };
        }

        case "ai_team_request_rework": {
          const background = args.background === true;
          emitNarrated(`🔁 已将审阅返工意见打回给团队，正在唤醒对应成员修改...`);
          const { ticketId, assigneeAgentId, snapshot: initialSnap } =
            await this.tools.requestRework({
              ...args,
              auto_drain: !background,
            });
          if (background) {
            void this.orchestrator
              .drainWithQaGate(this.orchestrator.getSession(initialSnap.run.runId))
              .catch(() => {});
          }
          const flow = await this.runCheckpointFlow(initialSnap, background, emitNarrated);
          return {
            text: `已创建返工单 \`${ticketId}\` 并派发给 \`${assigneeAgentId}\`。\n\n${summarizeRunSnapshot(flow.snapshot)}`,
            structured: {
              ok: true,
              ticket_id: ticketId,
              assignee_agent_id: assigneeAgentId,
              snapshot: flow.snapshot,
            },
          };
        }

        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }
    } finally {
      unsub();
    }
  }
}

export async function runCodexPluginMcpServer(
  configDir?: string,
  options?: { readonly preferredPlatform?: "codex_cli" | "claude_code" | "deepseek_harness" },
): Promise<void> {
  const store = new LayeredConfigStore(configDir);
  store.ensureHostDefaultModel(options?.preferredPlatform ?? "codex_cli");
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
        process.stdout.write(`${JSON.stringify(jsonRpcError(null, -32700, "Parse error"))}\n`);
        return;
      }

      const hasId = parsed.id !== undefined && parsed.id !== null;
      const hasMethod = typeof parsed.method === "string" && parsed.method.length > 0;
      if (hasId && !hasMethod) {
        const key = String(parsed.id);
        const pending = pendingClientReqs.get(key);
        if (pending) {
          pendingClientReqs.delete(key);
          clearTimeout(pending.timer);
          if (parsed.error && typeof parsed.error === "object") {
            pending.reject(
              new Error(String((parsed.error as Record<string, unknown>).message ?? "Client error")),
            );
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
          if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
        })
        .catch((err) => {
          if (hasId) {
            process.stdout.write(`${JSON.stringify(jsonRpcError(parsed.id, -32603, String(err)))}\n`);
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
