/** Pure argument builder and JSONL normalizer for `CodexCliAdapter` (domain-only imports). */

import {
  extractUsageBreakdown,
  redactText,
  type ExternalMcpServerConfig,
  type NormalizedEvent,
  type NormalizedEventKind,
} from "../domain/index.js";
import { resolveMcpServerEntries } from "./shared.js";

export interface CodexExecArgsOptions {
  readonly model: string;
  readonly worktree: string;
  readonly mcpEndpoint: string;
  readonly turnToken: string;
  readonly sandboxMode: "read-only" | "workspace-write" | "danger-full-access";
  readonly resumeSessionId?: string | null;
  readonly reasoningEffort?: string | null;
  readonly disableNativeSubagents?: boolean;
  readonly ignoreUserConfig?: boolean;
  readonly extraMcpServers?: readonly ExternalMcpServerConfig[];
  readonly extraArgs?: readonly string[];
  readonly sourceEnv?: NodeJS.ProcessEnv;
}

function tomlStr(value: string): string {
  return JSON.stringify(value);
}

function tomlInlineMap(entries: Readonly<Record<string, string>>): string {
  return `{${Object.entries(entries)
    .map(([k, v]) => `${JSON.stringify(k)}=${tomlStr(v)}`)
    .join(",")}}`;
}

function appendMcpConfigFlags(args: string[], options: CodexExecArgsOptions): void {
  const entries = resolveMcpServerEntries({
    mcpEndpoint: options.mcpEndpoint,
    turnToken: options.turnToken,
    extraMcpServers: options.extraMcpServers,
    sourceEnv: options.sourceEnv,
  });

  for (const entry of entries) {
    const prefix = `mcp_servers.${entry.serverId}`;
    if (entry.transport === "streamable_http") {
      args.push("-c", `${prefix}.url=${tomlStr(entry.url)}`, "-c", `${prefix}.enabled=true`);
      if (Object.keys(entry.headers).length > 0) {
        args.push("-c", `${prefix}.http_headers=${tomlInlineMap(entry.headers)}`);
      }
    } else {
      args.push("-c", `${prefix}.command=${tomlStr(entry.command)}`, "-c", `${prefix}.enabled=true`);
      if (entry.args.length > 0) {
        args.push("-c", `${prefix}.args=[${entry.args.map(tomlStr).join(",")}]`);
      }
      if (entry.cwd) args.push("-c", `${prefix}.cwd=${tomlStr(entry.cwd)}`);
      if (Object.keys(entry.env).length > 0) {
        args.push("-c", `${prefix}.env=${tomlInlineMap(entry.env)}`);
      }
    }
  }
}

/** Build `codex exec` or `codex exec resume <id>` argv with stdin prompt `-`. */
export function buildCodexExecArgs(options: CodexExecArgsOptions): string[] {
  const isResume = Boolean(options.resumeSessionId);
  const args: string[] = isResume ? ["exec", "resume"] : ["exec"];

  args.push("--json", "--skip-git-repo-check");
  if (options.ignoreUserConfig ?? true) {
    args.push("--ignore-user-config");
  }
  if (!isResume) {
    args.push("-C", options.worktree, "-s", options.sandboxMode);
    if (options.disableNativeSubagents ?? true) {
      args.push("--no-subagents");
    }
  }
  if (options.model.trim()) {
    args.push("-m", options.model.trim());
  }
  if (options.reasoningEffort?.trim()) {
    args.push("--effort", options.reasoningEffort.trim());
  }
  appendMcpConfigFlags(args, options);
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs);
  }
  if (isResume && options.resumeSessionId) {
    args.push(options.resumeSessionId);
  }
  args.push("-");
  return args;
}

/** Normalize a single JSONL event emitted by `codex exec --json`. */
export function normalizeCodexJsonEvent(
  raw: Record<string, unknown>,
  fallbackSessionId: string,
  model = "gpt-5.4",
): { event: NormalizedEvent; sessionId?: string } {
  const evType = String(raw.type ?? "thought");
  const threadId = typeof raw.thread_id === "string" && raw.thread_id ? raw.thread_id : undefined;
  const sessionId = threadId ?? fallbackSessionId;

  let kind: NormalizedEventKind = "thought";
  let summary = "";
  let tokens = 0;
  let costUsd = 0;
  let usageData: Record<string, unknown> = {};
  let errorCode: string | null = null;
  let toolName: string | null = null;

  if (evType === "thread.started" || evType === "turn.started") {
    kind = "thought";
    summary = evType === "thread.started" ? `Codex session started (${sessionId})` : "Codex turn started";
  } else if (evType === "turn.completed") {
    kind = "usage";
    const usage = typeof raw.usage === "object" && raw.usage !== null ? (raw.usage as Record<string, unknown>) : {};
    const breakdown = extractUsageBreakdown(usage, model);
    tokens = breakdown.totalTokens;
    costUsd = breakdown.costUsd;
    usageData = {
      input_tokens: breakdown.inputTokens,
      cached_input_tokens: breakdown.cachedInputTokens,
      output_tokens: breakdown.outputTokens,
    };
    summary = "Codex turn completed";
  } else if (evType === "turn.failed" || evType === "error") {
    kind = "error";
    const errObj = typeof raw.error === "object" && raw.error !== null ? (raw.error as Record<string, unknown>) : null;
    summary = String(errObj?.message ?? raw.message ?? raw.error ?? "Codex turn failed");
    errorCode = String(errObj?.code ?? raw.code ?? "CODEX_EXEC_ERROR");
  } else if (evType.startsWith("item.")) {
    const item = typeof raw.item === "object" && raw.item !== null ? (raw.item as Record<string, unknown>) : {};
    const itemType = String(item.type ?? "");
    if (itemType === "mcp_tool_call") {
      kind = "tool_call";
      toolName = String(item.tool ?? item.name ?? item.server ?? "mcp_tool");
      summary = String(item.result ?? item.text ?? toolName);
    } else if (itemType === "command_execution") {
      kind = "command";
      toolName = "shell";
      summary = String(item.aggregated_output ?? item.command ?? JSON.stringify(item));
    } else if (itemType === "file_change") {
      kind = "file_edit";
      toolName = "file_change";
      summary = String(item.text ?? JSON.stringify(item));
    } else {
      kind = "thought";
      summary = String(item.text ?? item.content ?? raw.text ?? "");
    }
  } else {
    summary = String(raw.message ?? raw.text ?? raw.content ?? "");
  }

  return {
    sessionId: threadId,
    event: {
      kind,
      summary: redactText(summary).slice(0, 4000),
      data: {
        native_session_id: sessionId,
        sessionId,
        ...(toolName ? { tool: toolName } : {}),
        ...usageData,
        toolName,
        errorCode,
        rawType: evType,
      },
      tokens,
      costUsd,
    },
  };
}
