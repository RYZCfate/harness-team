/** Pure CLI argument, MCP config, PreToolUse hook & stream-json normalizer for `ClaudeCodeAdapter`. */

import type {
  ExternalMcpServerConfig,
  NormalizedEvent,
  ReasoningEffort,
  SecurityPolicy,
} from "../domain/index.js";
import { extractUsageBreakdown, redactText } from "../domain/index.js";
import { evaluateCommandApproval, evaluateFileChangeApproval } from "./codex-approval-guard.js";
import { resolveMcpServerEntries } from "./shared.js";

export interface ClaudeExecArgsOptions {
  readonly model: string;
  readonly mcpConfigPath: string;
  readonly settingsPath?: string | null;
  readonly permissionMode: "plan" | "acceptEdits" | "dontAsk" | "default";
  readonly resumeSessionId?: string | null;
  readonly appendSystemPrompt?: string | null;
  readonly reasoningEffort?: ReasoningEffort | null;
  readonly disableNativeSubagents?: boolean;
  readonly extraArgs?: readonly string[];
}

export interface ClaudePreToolUseOutput {
  readonly hookSpecificOutput: {
    readonly hookEventName: "PreToolUse";
    readonly permissionDecision: "allow" | "deny" | "ask";
    readonly permissionDecisionReason: string;
  };
}

/** Build official Claude Code `--mcp-config` JSON (`mcpServers` map with Streamable HTTP & stdio). */
export function buildClaudeMcpConfigJson(options: {
  readonly mcpEndpoint: string;
  readonly turnToken: string;
  readonly extraMcpServers?: readonly ExternalMcpServerConfig[];
  readonly sourceEnv?: NodeJS.ProcessEnv;
}): Record<string, unknown> {
  const mcpServers: Record<string, Record<string, unknown>> = {};
  for (const entry of resolveMcpServerEntries(options)) {
    if (entry.transport === "streamable_http") {
      mcpServers[entry.serverId] = {
        type: "http",
        url: entry.url,
        ...(Object.keys(entry.headers).length > 0 ? { headers: entry.headers } : {}),
      };
    } else {
      mcpServers[entry.serverId] = {
        type: "stdio",
        command: entry.command,
        args: [...entry.args],
        ...(Object.keys(entry.env).length > 0 ? { env: entry.env } : {}),
      };
    }
  }
  return { mcpServers };
}

/** Build official Claude Code `--settings` JSON wiring our PreToolUse ScopeGuard hook & plugins. */
export function buildClaudeSettingsJson(options: {
  readonly nodeExecPath: string;
  readonly hookScriptPath: string;
  readonly enabledHostPlugins?: readonly string[];
  readonly disabledHostPlugins?: readonly string[];
}): Record<string, unknown> {
  const quotedNode = JSON.stringify(options.nodeExecPath);
  const quotedHook = JSON.stringify(options.hookScriptPath);
  const enabledPlugins: Record<string, boolean> = {};
  for (const pid of options.enabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean && !clean.startsWith("harness-team")) enabledPlugins[clean] = true;
  }
  for (const pid of options.disabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean) enabledPlugins[clean] = false;
  }
  return {
    hooks: {
      PreToolUse: [
        {
          matcher: "Edit|Write|MultiEdit|NotebookEdit|Bash",
          hooks: [
            {
              type: "command",
              command: `${quotedNode} ${quotedHook}`,
            },
          ],
        },
      ],
    },
    ...(Object.keys(enabledPlugins).length > 0 ? { enabledPlugins } : {}),
  };
}

/** Evaluate a Claude Code `PreToolUse` stdin payload against `SecurityPolicy` before execution. */
export function evaluateClaudePreToolUse(
  hookInput: Readonly<Record<string, unknown>>,
  policy: SecurityPolicy,
): ClaudePreToolUseOutput | null {
  const toolName = String(hookInput.tool_name ?? "").trim();
  const toolInput =
    typeof hookInput.tool_input === "object" && hookInput.tool_input !== null
      ? (hookInput.tool_input as Record<string, unknown>)
      : {};

  if (toolName === "Bash") {
    const cmd = typeof toolInput.command === "string" ? toolInput.command : "";
    const verdict = evaluateCommandApproval(cmd);
    if (verdict.decision === "decline") {
      return {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: verdict.reason,
        },
      };
    }
    return null;
  }

  if (
    toolName === "Edit" ||
    toolName === "Write" ||
    toolName === "MultiEdit" ||
    toolName === "NotebookEdit"
  ) {
    const targets: string[] = [];
    for (const k of ["file_path", "path", "notebook_path"]) {
      if (typeof toolInput[k] === "string" && toolInput[k].trim()) {
        targets.push(toolInput[k].trim());
      }
    }
    if (Array.isArray(toolInput.edits)) {
      for (const item of toolInput.edits) {
        if (typeof item === "object" && item !== null) {
          const fp = (item as Record<string, unknown>).file_path;
          if (typeof fp === "string" && fp.trim()) targets.push(fp.trim());
        }
      }
    }
    const verdict = evaluateFileChangeApproval(targets, policy);
    if (verdict.decision === "decline") {
      return {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: verdict.reason,
        },
      };
    }
  }
  return null;
}

/**
 * Emit a self-contained ESM Node 24 PreToolUse hook script for a specific `SecurityPolicy`.
 * Enforces identical pre-write & pre-command guardrails even when bundled as a single-file MCP server.
 */
export function renderClaudePreToolUseHookScript(policy: SecurityPolicy): string {
  const cfg = JSON.stringify({
    worktreeRoot: policy.worktreeRoot,
    writeScope: policy.writeScope,
    frozenPaths: policy.frozenPaths,
  });
  return `import path from "node:path";
const POLICY = ${cfg};
const FORBIDDEN_CMD = [
  /\\bgit\\s+(?:-[a-zA-Z0-9]+\\s+\\S+\\s+)*(?:push|checkout|switch|merge|rebase|reset|worktree|update-ref|clean|sparse-checkout|commit)\\b/i,
  /\\bgit\\s+branch\\s+-[dDmM]\\b/i,
  /\\brm\\s+-[a-z]*r[a-z]*f[a-z]*\\s+(?:\\/|~|\\.\\.)/i,
];
function globToRegex(pat) {
  const norm = String(pat).replace(/\\\\/g, "/").replace(/^\\.?\\//, "");
  let re = "^";
  for (let i = 0; i < norm.length; i += 1) {
    if (norm.slice(i, i + 3) === "**/") { re += "(?:.+/)?"; i += 2; }
    else if (norm.slice(i, i + 2) === "**") { re += ".*"; i += 1; }
    else if (norm[i] === "*") { re += "[^/]*"; }
    else if (norm[i] === "?") { re += "[^/]"; }
    else { re += norm[i].replace(/[.+^$()|[\\]\\\\]/g, "\\\\$&"); }
  }
  return new RegExp(re + "$");
}
function normDrive(p) {
  return /^[A-Z]:/.test(p) ? p[0].toLowerCase() + p.slice(1) : p;
}
function toRel(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (path.isAbsolute(s)) {
    const rel = path.relative(normDrive(path.resolve(POLICY.worktreeRoot)), normDrive(path.resolve(s)));
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
    return rel.replace(/\\\\/g, "/");
  }
  const norm = path.posix.normalize(s.replace(/\\\\/g, "/")).replace(/^\\.?\\//, "");
  return norm.startsWith("..") ? null : norm;
}
function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
  }));
}
let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => { buf += c; });
process.stdin.on("end", () => {
  try {
    const data = JSON.parse(buf || "{}");
    const name = String(data.tool_name || "");
    const inp = (data.tool_input && typeof data.tool_input === "object") ? data.tool_input : {};
    if (name === "Bash") {
      const cmd = String(inp.command || "");
      for (const re of FORBIDDEN_CMD) {
        if (re.test(cmd)) { deny("PreToolUse ScopeGuard blocked forbidden command: " + cmd.slice(0, 120)); return; }
      }
      return;
    }
    if (name === "Edit" || name === "Write" || name === "MultiEdit" || name === "NotebookEdit") {
      const targets = [inp.file_path, inp.path, inp.notebook_path].filter((v) => typeof v === "string" && v.trim());
      if (Array.isArray(inp.edits)) {
        for (const ed of inp.edits) {
          if (ed && typeof ed === "object" && typeof ed.file_path === "string" && ed.file_path.trim()) {
            targets.push(ed.file_path.trim());
          }
        }
      }
      if (POLICY.writeScope.length === 0) { deny("Role is read-only (empty write_scope)"); return; }
      const frozenRes = POLICY.frozenPaths.map(globToRegex);
      const allowRes = POLICY.writeScope.map(globToRegex);
      for (const t of targets) {
        const rel = toRel(t);
        if (!rel || rel.startsWith(".ai_team/") || rel.startsWith(".git/") || frozenRes.some((r) => r.test(rel)) || !allowRes.some((r) => r.test(rel))) {
          deny("PreToolUse ScopeGuard blocked out-of-scope file edit: " + t);
          return;
        }
      }
    }
  } catch { /* Non-JSON stdin: fail open for read-only metadata hooks */ }
});
`;
}

/** Build official Claude Code CLI headless arguments (`claude -p --output-format stream-json`). */
export function buildClaudeExecArgs(options: ClaudeExecArgsOptions): string[] {
  const args: string[] = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--model",
    options.model,
    "--permission-mode",
    options.permissionMode,
    "--mcp-config",
    options.mcpConfigPath,
    "--strict-mcp-config",
  ];
  if (options.settingsPath) {
    args.push("--settings", options.settingsPath);
  }
  if (options.resumeSessionId) {
    args.push("--resume", options.resumeSessionId);
  } else if (options.appendSystemPrompt?.trim()) {
    args.push("--append-system-prompt", options.appendSystemPrompt.trim());
  }
  if (options.reasoningEffort) {
    args.push("--effort", options.reasoningEffort);
  }
  if (options.disableNativeSubagents ?? true) {
    args.push("--disallowedTools", "Agent,Task");
  }
  for (const extra of options.extraArgs ?? []) {
    args.push(extra);
  }
  return args;
}

/** Normalize one Claude Code `--output-format stream-json` NDJSON event into NormalizedEvent(s). */
export function normalizeClaudeJsonEvent(
  parsed: Readonly<Record<string, unknown>>,
  fallbackSessionId: string,
  model = "",
): { events: NormalizedEvent[]; sessionId?: string } {
  const type = String(parsed.type ?? "");
  const rawSid = typeof parsed.session_id === "string" && parsed.session_id.trim()
    ? parsed.session_id.trim()
    : undefined;
  const sessionId = rawSid ?? fallbackSessionId;

  if (type === "system") {
    const subtype = String(parsed.subtype ?? "init");
    return {
      sessionId: rawSid,
      events: [
        {
          kind: "thought",
          summary: `claude ${subtype}: ${sessionId}`,
          data: { sessionId, subtype },
          tokens: 0,
          costUsd: 0,
        },
      ],
    };
  }

  if (type === "assistant") {
    const msg =
      typeof parsed.message === "object" && parsed.message !== null
        ? (parsed.message as Record<string, unknown>)
        : {};
    const content = Array.isArray(msg.content) ? msg.content : [];
    const events: NormalizedEvent[] = [];
    for (const rawBlock of content) {
      if (typeof rawBlock !== "object" || rawBlock === null) continue;
      const block = rawBlock as Record<string, unknown>;
      const bType = String(block.type ?? "");
      if (bType === "tool_use") {
        const name = String(block.name ?? "tool");
        events.push({
          kind: "tool_call",
          summary: `tool_call: ${name}`,
          data: { sessionId, tool: name, id: block.id ?? null },
          tokens: 0,
          costUsd: 0,
        });
      } else if (bType === "text" && typeof block.text === "string" && block.text.trim()) {
        events.push({
          kind: "thought",
          summary: redactText(block.text).slice(0, 4000),
          data: { sessionId },
          tokens: 0,
          costUsd: 0,
        });
      } else if (bType === "thinking" && typeof block.thinking === "string" && block.thinking.trim()) {
        events.push({
          kind: "thought",
          summary: redactText(block.thinking).slice(0, 1200),
          data: { sessionId, thinking: true },
          tokens: 0,
          costUsd: 0,
        });
      }
    }
    return { sessionId: rawSid, events };
  }

  if (type === "result") {
    const rawUsage =
      typeof parsed.usage === "object" && parsed.usage !== null
        ? ({ ...(parsed.usage as Record<string, unknown>) } as Record<string, unknown>)
        : {};
    if (typeof parsed.total_cost_usd === "number" && Number.isFinite(parsed.total_cost_usd)) {
      rawUsage.total_cost_usd = parsed.total_cost_usd;
    }
    const usage = extractUsageBreakdown(rawUsage, model);
    const isError = parsed.is_error === true || String(parsed.subtype ?? "").includes("error");
    const events: NormalizedEvent[] = [];
    if (usage.totalTokens > 0 || usage.costUsd > 0) {
      events.push({
        kind: "usage",
        summary: `usage: ${usage.totalTokens} tokens${usage.cachedInputTokens > 0 ? ` (${usage.cachedInputTokens} cached)` : ""}`,
        data: {
          sessionId,
          input_tokens: usage.inputTokens,
          cached_input_tokens: usage.cachedInputTokens,
          output_tokens: usage.outputTokens,
          cost_usd: usage.costUsd,
        },
        tokens: usage.totalTokens,
        costUsd: usage.costUsd,
      });
    }
    if (isError) {
      const errText = redactText(String(parsed.result ?? parsed.error ?? "Claude Code turn error"));
      events.push({
        kind: "error",
        summary: errText.slice(0, 1000),
        data: { sessionId, errorCode: "CLAUDE_RESULT_ERROR" },
        tokens: 0,
        costUsd: 0,
      });
    } else {
      events.push({
        kind: "done",
        summary: redactText(String(parsed.result ?? "Claude Code turn completed")).slice(0, 1200),
        data: { sessionId },
        tokens: 0,
        costUsd: 0,
      });
    }
    return { sessionId: rawSid, events };
  }

  return { sessionId: rawSid, events: [] };
}
