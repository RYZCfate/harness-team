/** Pure argument builder and JSONL normalizer for `CodexCliAdapter` (domain-only imports). */

import {
  redactText,
  type ExternalMcpServerConfig,
  type NormalizedEvent,
  type NormalizedEventKind,
} from "../domain/index.js";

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

function resolveEnvValue(ref: string, sourceEnv: NodeJS.ProcessEnv): string | null {
  if (!ref.startsWith("env:")) return null;
  const val = sourceEnv[ref.slice("env:".length)];
  return val && val.length > 0 ? val : null;
}

function appendMcpConfigFlags(
  args: string[],
  options: CodexExecArgsOptions,
): void {
  const sourceEnv = options.sourceEnv ?? process.env;
  const hasBusMcp =
    options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://");

  if (hasBusMcp) {
    args.push(
      "-c",
      `mcp_servers.ai_team.url=${tomlStr(options.mcpEndpoint)}`,
      "-c",
      `mcp_servers.ai_team.http_headers={Authorization=${tomlStr(`Bearer ${options.turnToken}`)}}`,
      "-c",
      "mcp_servers.ai_team.enabled=true",
    );
  }

  for (const srv of options.extraMcpServers ?? []) {
    const prefix = `mcp_servers.${srv.server_id}`;
    if (srv.transport === "streamable_http" && srv.url) {
      args.push("-c", `${prefix}.url=${tomlStr(srv.url)}`, "-c", `${prefix}.enabled=true`);
      const hdrPairs: string[] = [];
      for (const [k, ref] of Object.entries(srv.header_refs ?? {})) {
        const val = resolveEnvValue(ref, sourceEnv);
        if (val) hdrPairs.push(`${JSON.stringify(k)}=${tomlStr(val)}`);
      }
      if (hdrPairs.length > 0) {
        args.push("-c", `${prefix}.http_headers={${hdrPairs.join(",")}}`);
      }
    } else if (srv.transport === "stdio" && srv.command) {
      args.push("-c", `${prefix}.command=${tomlStr(srv.command)}`, "-c", `${prefix}.enabled=true`);
      if (srv.args.length > 0) {
        args.push("-c", `${prefix}.args=[${srv.args.map(tomlStr).join(",")}]`);
      }
      if (srv.cwd) {
        args.push("-c", `${prefix}.cwd=${tomlStr(srv.cwd)}`);
      }
      const envPairs: string[] = [];
      for (const [k, ref] of Object.entries(srv.env_refs ?? {})) {
        const val = resolveEnvValue(ref, sourceEnv);
        if (val) envPairs.push(`${JSON.stringify(k)}=${tomlStr(val)}`);
      }
      if (envPairs.length > 0) {
        args.push("-c", `${prefix}.env={${envPairs.join(",")}}`);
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
): { event: NormalizedEvent; sessionId?: string } {
  const evType = String(raw.type ?? "thought");
  const threadId = typeof raw.thread_id === "string" && raw.thread_id ? raw.thread_id : undefined;
  const sessionId = threadId ?? fallbackSessionId;

  let kind: NormalizedEventKind = "thought";
  let summary = "";
  let tokens = 0;
  let errorCode: string | null = null;
  let toolName: string | null = null;

  if (evType === "thread.started" || evType === "turn.started") {
    kind = "thought";
    summary = evType === "thread.started" ? `Codex session started (${sessionId})` : "Codex turn started";
  } else if (evType === "turn.completed") {
    kind = "usage";
    const usage = typeof raw.usage === "object" && raw.usage !== null ? (raw.usage as Record<string, unknown>) : {};
    tokens = Number(usage.input_tokens ?? 0) + Number(usage.output_tokens ?? 0);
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
        toolName,
        errorCode,
        rawType: evType,
      },
      tokens,
      costUsd: 0,
    },
  };
}
