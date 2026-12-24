/** Pre-execution approval guards & config overlay for `CodexAppServerAdapter` (domain-only). */

import path from "node:path";

import {
  isIgnoredControlPath,
  matchesScopePattern,
  normalizePosixRelpath,
  type ExternalMcpServerConfig,
  type SecurityPolicy,
} from "../domain/index.js";
import { resolveSecretEnvRefs } from "./deepseek-harness.js";

export interface FileApprovalVerdict {
  readonly decision: "accept" | "decline";
  readonly blockedPaths: readonly string[];
  readonly reason: string;
}

export interface CommandApprovalVerdict {
  readonly decision: "accept" | "decline";
  readonly reason: string;
}

const FORBIDDEN_COMMAND_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  { pattern: /\bgit\s+(?:-[a-zA-Z0-9]+\s+\S+\s+)*(?:push|checkout|switch|merge|rebase|reset|worktree|update-ref|clean|sparse-checkout|commit)\b/i, reason: "Git write/branch command forbidden for isolated worker" },
  { pattern: /\bgit\s+branch\s+-[dDmM]\b/i, reason: "Git branch mutation forbidden for isolated worker" },
  { pattern: /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+(?:\/|~|\.\.)/i, reason: "Destructive root/parent delete forbidden" },
];

function toWorktreeRelPath(rawPath: string, worktreeRoot: string): string | null {
  const trimmed = rawPath.trim();
  if (!trimmed) return null;
  if (path.isAbsolute(trimmed)) {
    const rel = path.relative(path.resolve(worktreeRoot), path.resolve(trimmed));
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
      return null;
    }
    try {
      return normalizePosixRelpath(rel);
    } catch {
      return null;
    }
  }
  try {
    return normalizePosixRelpath(trimmed);
  } catch {
    return null;
  }
}

/**
 * Evaluate a Codex `item/fileChange/requestApproval` BEFORE files are written to disk.
 * Rejects writes outside `policy.writeScope`, writes to `policy.frozenPaths`, or worktree escapes.
 */
export function evaluateFileChangeApproval(
  targetPaths: readonly string[],
  policy: SecurityPolicy,
): FileApprovalVerdict {
  if (policy.writeScope.length === 0) {
    return {
      decision: "decline",
      blockedPaths: targetPaths.length > 0 ? [...targetPaths] : ["(read-only role)"],
      reason: "Role is read-only (empty write_scope)",
    };
  }
  if (targetPaths.length === 0) {
    return { decision: "accept", blockedPaths: [], reason: "No explicit paths to reject" };
  }

  const blocked: string[] = [];
  for (const raw of targetPaths) {
    const rel = toWorktreeRelPath(raw, policy.worktreeRoot);
    if (!rel) {
      blocked.push(raw);
      continue;
    }
    if (isIgnoredControlPath(rel)) {
      blocked.push(rel);
      continue;
    }
    if (policy.frozenPaths.some((pat) => matchesScopePattern(rel, pat))) {
      blocked.push(rel);
      continue;
    }
    if (!policy.writeScope.some((pat) => matchesScopePattern(rel, pat))) {
      blocked.push(rel);
    }
  }

  if (blocked.length > 0) {
    return {
      decision: "decline",
      blockedPaths: blocked,
      reason: `Pre-write ScopeGuard blocked out-of-scope paths: ${blocked.join(", ")}`,
    };
  }
  return { decision: "accept", blockedPaths: [], reason: "All target paths within write_scope" };
}

/**
 * Evaluate a Codex `item/commandExecution/requestApproval` BEFORE execution.
 * Blocks Git write/branch mutations and parent-escaping destructive deletes.
 */
export function evaluateCommandApproval(
  command: string | readonly string[] | null | undefined,
): CommandApprovalVerdict {
  const joined = Array.isArray(command) ? command.join(" ") : String(command ?? "");
  const trimmed = joined.trim();
  if (!trimmed) {
    return { decision: "accept", reason: "Empty command" };
  }
  for (const rule of FORBIDDEN_COMMAND_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      return { decision: "decline", reason: `${rule.reason}: ${trimmed.slice(0, 140)}` };
    }
  }
  return { decision: "accept", reason: "Command allowed within worktree sandbox" };
}

/** Build inline `config` JSON overlay passed to Codex `thread/start` and `thread/resume`. */
export function buildCodexAppServerConfigOverlay(options: {
  readonly mcpEndpoint: string;
  readonly turnToken: string;
  readonly disableNativeSubagents?: boolean;
  readonly extraMcpServers?: readonly ExternalMcpServerConfig[];
  readonly enabledHostPlugins?: readonly string[];
  readonly disabledHostPlugins?: readonly string[];
  readonly sourceEnv?: NodeJS.ProcessEnv;
}): Record<string, unknown> {
  const sourceEnv = options.sourceEnv ?? process.env;
  const mcpServers: Record<string, Record<string, unknown>> = {};

  if (options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://")) {
    mcpServers.ai_team = {
      url: options.mcpEndpoint,
      http_headers: { Authorization: `Bearer ${options.turnToken}` },
      enabled: true,
    };
  }

  for (const srv of options.extraMcpServers ?? []) {
    if (srv.transport === "streamable_http" && srv.url) {
      const headers = resolveSecretEnvRefs(srv.header_refs ?? {}, sourceEnv);
      mcpServers[srv.server_id] = {
        url: srv.url,
        enabled: true,
        ...(Object.keys(headers).length > 0 ? { http_headers: headers } : {}),
      };
    } else if (srv.transport === "stdio" && srv.command) {
      const envMap = resolveSecretEnvRefs(srv.env_refs ?? {}, sourceEnv);
      mcpServers[srv.server_id] = {
        command: srv.command,
        args: [...srv.args],
        enabled: true,
        ...(srv.cwd ? { cwd: srv.cwd } : {}),
        ...(Object.keys(envMap).length > 0 ? { env: envMap } : {}),
      };
    }
  }

  const plugins: Record<string, { enabled: boolean }> = {};
  for (const pid of options.enabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean && !clean.startsWith("harness-team")) plugins[clean] = { enabled: true };
  }
  for (const pid of options.disabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean) plugins[clean] = { enabled: false };
  }

  return {
    mcp_servers: mcpServers,
    ...(Object.keys(plugins).length > 0 ? { plugins } : {}),
    ...(options.disableNativeSubagents ?? true ? { features: { multi_agent_v2: false } } : {}),
  };
}
