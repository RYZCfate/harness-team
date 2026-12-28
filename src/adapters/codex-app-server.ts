/**
 * Persistent multi-thread `CodexAppServerAdapter` powered by Codex's native `app-server` JSON-RPC.
 *
 * Advantages over cold one-shot `codex exec`:
 * - Zero cold-start per wakeup (one persistent `codex app-server` multiplexing isolated worker threads)
 * - Pre-write ScopeGuard via `item/fileChange/requestApproval` (blocks out-of-scope edits BEFORE disk write)
 * - Pre-exec command guard via `item/commandExecution/requestApproval` (blocks git branch/push mutations)
 * - Real-time mid-turn human interjection via `turn/steer` and millisecond `turn/interrupt`
 * - Native per-role `effort` (`low` | `medium` | `high` | `xhigh` | `max`)
 */

import {
  extractUsageBreakdown,
  redactText,
  renderWakeupPrompt,
  resolveSecretEnvRefs,
  type AdapterCapabilities,
  type HarnessCliSlot,
  type NormalizedEvent,
  type NormalizedEventKind,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter } from "./base.js";
import { CodexAppServerClient } from "./codex-app-rpc.js";
import {
  buildCodexAppServerConfigOverlay,
  evaluateCommandApproval,
  evaluateFileChangeApproval,
} from "./codex-approval-guard.js";

interface ActiveTurnState {
  readonly runId: string;
  readonly agentId: string;
  readonly turnToken: string;
  readonly threadId: string;
  turnId: string | null;
  readonly policy: SecurityPolicy;
  readonly itemPaths: Map<string, string[]>;
  readonly queue: NormalizedEvent[];
  done: boolean;
  wake?: () => void;
}

function pushEvent(state: ActiveTurnState, ev: NormalizedEvent): void {
  state.queue.push(ev);
  const w = state.wake;
  state.wake = undefined;
  w?.();
}

function finishTurn(state: ActiveTurnState): void {
  state.done = true;
  const w = state.wake;
  state.wake = undefined;
  w?.();
}

function extractPathsFromFileChangeItem(item: Record<string, unknown>): string[] {
  const paths: string[] = [];
  const changes = item.changes;
  if (Array.isArray(changes)) {
    for (const c of changes) {
      if (typeof c === "object" && c !== null && typeof (c as Record<string, unknown>).path === "string") {
        paths.push(String((c as Record<string, unknown>).path));
      }
    }
  } else if (typeof changes === "object" && changes !== null) {
    paths.push(...Object.keys(changes as Record<string, unknown>));
  }
  return paths;
}

function formatCodexThreadTitle(ctx: WakeupContextPack): string {
  const roleNames: Record<string, string> = {
    architect: "架构师",
    developer: "开发",
    dev: "开发",
    qa: "测试 QA",
    reviewer: "审查",
  };
  const label = roleNames[ctx.role] ?? (ctx.roleTitle || ctx.role);
  const modSuffix = ctx.moduleId ? `/${ctx.moduleId}` : "";
  return `[AI Team · ${label}${modSuffix}] ${ctx.agentId}`;
}

function normalizeAppServerItem(
  item: Record<string, unknown>,
  threadId: string,
): NormalizedEvent {
  const itemType = String(item.type ?? "agentMessage");
  let kind: NormalizedEventKind = "thought";
  let toolName: string | null = null;
  let summary = "";

  if (itemType === "mcpToolCall" || itemType === "dynamicToolCall") {
    kind = "tool_call";
    toolName = String(item.tool ?? item.name ?? item.server ?? "mcp_tool");
    summary = String(item.result ?? item.text ?? toolName);
  } else if (itemType === "commandExecution") {
    kind = "command";
    toolName = "shell";
    summary = String(item.aggregatedOutput ?? item.command ?? JSON.stringify(item));
  } else if (itemType === "fileChange") {
    kind = "file_edit";
    toolName = "file_change";
    const files = extractPathsFromFileChangeItem(item);
    summary = files.length > 0 ? `Modified ${files.join(", ")}` : "File change completed";
  } else {
    kind = "thought";
    summary = String(item.text ?? item.content ?? "");
  }

  return {
    kind,
    summary: redactText(summary).slice(0, 4000),
    data: {
      native_session_id: threadId,
      sessionId: threadId,
      ...(toolName ? { tool: toolName } : {}),
      itemType,
    },
    tokens: 0,
    costUsd: 0,
  };
}

export class CodexAppServerAdapter implements HarnessAdapter {
  readonly capabilities: AdapterCapabilities = {
    supportsResume: true,
    supportsMcpInjection: true,
    supportsPermissionHook: true,
    reportsUsage: true,
    supportsSandbox: true,
  };

  private readonly slot: HarnessCliSlot;
  private readonly client: CodexAppServerClient;
  private readonly threadIds = new Map<string, string>();
  private readonly threadConfigHash = new Map<string, string>();
  private readonly activeByThread = new Map<string, ActiveTurnState>();
  private readonly activeByToken = new Map<string, ActiveTurnState>();
  private readonly activeByAgent = new Map<string, ActiveTurnState>();

  constructor(slot: HarnessCliSlot) {
    this.slot = slot;
    this.client = new CodexAppServerClient({
      command: slot.command,
      envOverlay: resolveSecretEnvRefs(slot.env_refs),
      onNotification: (method, params) => this.handleNotification(method, params),
      onServerRequest: (method, params) => this.handleServerRequest(method, params),
    });
  }

  getThreadId(runId: string, agentId: string): string | undefined {
    return this.threadIds.get(`${runId}:${agentId}`);
  }

  private handleNotification(method: string, params: Record<string, unknown>): void {
    const threadId = typeof params.threadId === "string" ? params.threadId : null;
    if (!threadId) return;
    const state = this.activeByThread.get(threadId);
    if (!state) return;

    if (method === "turn/started") {
      const turn = params.turn as Record<string, unknown> | undefined;
      if (turn && typeof turn.id === "string") state.turnId = turn.id;
      return;
    }

    if (method === "item/started") {
      const item = (params.item ?? {}) as Record<string, unknown>;
      if (item.type === "fileChange" && typeof item.id === "string") {
        state.itemPaths.set(item.id, extractPathsFromFileChangeItem(item));
      }
      return;
    }

    if (method === "item/completed") {
      const item = (params.item ?? {}) as Record<string, unknown>;
      if (item.type === "userMessage") return;
      pushEvent(state, normalizeAppServerItem(item, threadId));
      return;
    }

    if (method === "turn/completed") {
      const turn = (params.turn ?? {}) as Record<string, unknown>;
      const status = String(turn.status ?? "completed");
      if (status === "failed") {
        const errObj = turn.error as Record<string, unknown> | undefined;
        pushEvent(state, {
          kind: "error",
          summary: redactText(String(errObj?.message ?? "Codex app-server turn failed")),
          data: { native_session_id: threadId, errorCode: "CODEX_TURN_FAILED" },
          tokens: 0,
          costUsd: 0,
        });
      } else {
        const usage = (turn.usage ?? params.usage ?? {}) as Record<string, unknown>;
        const breakdown = extractUsageBreakdown(usage, this.slot.model);
        pushEvent(state, {
          kind: "usage",
          summary: `Codex turn ${status}`,
          data: {
            native_session_id: threadId,
            status,
            input_tokens: breakdown.inputTokens,
            cached_input_tokens: breakdown.cachedInputTokens,
            output_tokens: breakdown.outputTokens,
          },
          tokens: breakdown.totalTokens,
          costUsd: breakdown.costUsd,
        });
      }
      finishTurn(state);
    }
  }

  private handleServerRequest(
    method: string,
    params: Record<string, unknown>,
  ): Record<string, unknown> {
    const threadId = typeof params.threadId === "string" ? params.threadId : null;
    const state = threadId ? this.activeByThread.get(threadId) : undefined;

    if (method === "item/fileChange/requestApproval" || method === "applyPatchApproval") {
      if (!state) return { decision: "decline" };
      const itemId = String(params.itemId ?? params.callId ?? "");
      const knownPaths = state.itemPaths.get(itemId) ?? [];
      const explicitPaths =
        knownPaths.length > 0
          ? knownPaths
          : typeof params.fileChanges === "object" && params.fileChanges !== null
            ? Object.keys(params.fileChanges as Record<string, unknown>)
            : typeof params.grantRoot === "string"
              ? [params.grantRoot]
              : [];
      const verdict = evaluateFileChangeApproval(explicitPaths, state.policy);
      if (verdict.decision === "decline") {
        pushEvent(state, {
          kind: "thought",
          summary: redactText(`[PRE-WRITE GUARD DECLINED] ${verdict.reason}`),
          data: { native_session_id: state.threadId, blockedPaths: verdict.blockedPaths },
          tokens: 0,
          costUsd: 0,
        });
      }
      return { decision: verdict.decision };
    }

    if (method === "item/commandExecution/requestApproval" || method === "execCommandApproval") {
      const verdict = evaluateCommandApproval(params.command as string | string[] | undefined);
      if (verdict.decision === "decline" && state) {
        pushEvent(state, {
          kind: "thought",
          summary: redactText(`[COMMAND GUARD DECLINED] ${verdict.reason}`),
          data: { native_session_id: state.threadId },
          tokens: 0,
          costUsd: 0,
        });
      }
      return { decision: verdict.decision };
    }

    if (method === "item/permissions/requestApproval") {
      return { decision: "decline" };
    }

    return { decision: "decline" };
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const key = `${ctx.runId}:${ctx.agentId}`;
    const existingThreadId = this.threadIds.get(key) ?? ctx.nativeSessionId ?? null;
    const isResume = existingThreadId !== null;
    const prompt = renderWakeupPrompt(ctx, isResume);

    try {
      await this.client.ensureStarted();
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Failed to start codex app-server (${this.slot.command}): ${String(err)}`),
        data: { errorCode: "CODEX_APP_SERVER_SPAWN_ERROR" },
        tokens: 0,
        costUsd: 0,
      };
      return;
    }

    const sandbox = policy.writeScope.length === 0 ? "read-only" : "workspace-write";
    const configOverlay = buildCodexAppServerConfigOverlay({
      mcpEndpoint,
      turnToken: ctx.turnToken,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      enabledHostPlugins: policy.enabledHostPlugins,
      disabledHostPlugins: policy.disabledHostPlugins,
    });

    const baseThreadParams = {
      cwd: worktree,
      model: this.slot.model,
      sandbox,
      approvalPolicy: "on-request",
      config: configOverlay,
    };

    const configHash = JSON.stringify(configOverlay);
    const threadAlreadyLive =
      this.threadIds.get(key) === existingThreadId &&
      existingThreadId !== null &&
      this.threadConfigHash.get(key) === configHash;

    let threadId = existingThreadId;
    try {
      if (threadAlreadyLive && existingThreadId) {
        // Warm live thread with identical MCP/plugin config: go straight to `turn/start` to preserve KV cache!
        threadId = existingThreadId;
      } else if (isResume && existingThreadId) {
        const res = await this.client.request("thread/resume", {
          ...baseThreadParams,
          threadId: existingThreadId,
        });
        const t = res.thread as Record<string, unknown> | undefined;
        threadId = typeof t?.id === "string" ? t.id : existingThreadId;
        this.threadConfigHash.set(key, configHash);
      } else {
        const res = await this.client.request("thread/start", baseThreadParams);
        const t = res.thread as Record<string, unknown> | undefined;
        if (!t || typeof t.id !== "string") {
          throw new Error("thread/start returned no thread.id");
        }
        threadId = t.id;
        this.threadConfigHash.set(key, configHash);
        await this.client
          .request("thread/name/set", { threadId, name: formatCodexThreadTitle(ctx) }, 5_000)
          .catch(() => {
            // Non-fatal if an older Codex build omits thread/name/set.
          });
      }
      this.threadIds.set(key, threadId);
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Codex thread init failed: ${String(err)}`),
        data: { errorCode: "CODEX_THREAD_INIT_ERROR" },
        tokens: 0,
        costUsd: 0,
      };
      return;
    }

    const state: ActiveTurnState = {
      runId: ctx.runId,
      agentId: ctx.agentId,
      turnToken: ctx.turnToken,
      threadId,
      turnId: null,
      policy,
      itemPaths: new Map(),
      queue: [],
      done: false,
    };
    this.activeByThread.set(threadId, state);
    this.activeByToken.set(ctx.turnToken, state);
    this.activeByAgent.set(key, state);

    try {
      const turnParams: Record<string, unknown> = {
        threadId,
        input: [{ type: "text", text: prompt }],
        model: this.slot.model,
      };
      if (policy.reasoningEffort) {
        turnParams.effort = policy.reasoningEffort;
      }
      const turnRes = await this.client.request("turn/start", turnParams);
      const turnObj = turnRes.turn as Record<string, unknown> | undefined;
      if (turnObj && typeof turnObj.id === "string") {
        state.turnId = turnObj.id;
      }

      while (!state.done || state.queue.length > 0) {
        if (state.queue.length > 0) {
          yield state.queue.shift()!;
          continue;
        }
        await new Promise<void>((resolve) => {
          state.wake = resolve;
        });
      }
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Codex turn/start failed: ${String(err)}`),
        data: { native_session_id: threadId, errorCode: "CODEX_TURN_START_ERROR" },
        tokens: 0,
        costUsd: 0,
      };
    } finally {
      this.activeByThread.delete(threadId);
      this.activeByToken.delete(ctx.turnToken);
      this.activeByAgent.delete(key);
    }
  }

  /** Inject live human guidance directly into an in-flight Codex turn via native `turn/steer`. */
  async steerTurn(runId: string, agentId: string, guidance: string): Promise<boolean> {
    const state = this.activeByAgent.get(`${runId}:${agentId}`);
    if (!state || !state.turnId || state.done) return false;
    try {
      await this.client.request("turn/steer", {
        threadId: state.threadId,
        expectedTurnId: state.turnId,
        input: [{ type: "text", text: `[HUMAN INTERJECTION] ${guidance}` }],
      });
      return true;
    } catch {
      return false;
    }
  }

  async cancel(runToken: string): Promise<void> {
    const state = this.activeByToken.get(runToken);
    if (!state) return;
    if (state.turnId) {
      try {
        await this.client.request("turn/interrupt", {
          threadId: state.threadId,
          turnId: state.turnId,
        }, 5_000);
      } catch {
        // Ignore interrupt failure if turn already completed.
      }
    }
    finishTurn(state);
  }

  async dispose(): Promise<void> {
    for (const state of this.activeByToken.values()) {
      finishTurn(state);
    }
    this.activeByThread.clear();
    this.activeByToken.clear();
    this.activeByAgent.clear();
    await this.client.dispose();
  }

  async healthcheck(): Promise<boolean> {
    try {
      await this.client.ensureStarted();
      return this.client.isRunning;
    } catch {
      return false;
    }
  }
}
