/** Shared domain-only helpers for harness adapters (MCP config resolution, slot IDs, process spawn). */

import { spawn, type ChildProcess, type StdioOptions } from "node:child_process";

import {
  resolvePortableSpawn,
  resolveSecretEnvRefs,
  type ExternalMcpServerConfig,
} from "../domain/index.js";

export type ResolvedMcpServerEntry =
  | {
      readonly serverId: string;
      readonly transport: "streamable_http";
      readonly url: string;
      readonly headers: Readonly<Record<string, string>>;
    }
  | {
      readonly serverId: string;
      readonly transport: "stdio";
      readonly command: string;
      readonly args: readonly string[];
      readonly cwd?: string;
      readonly env: Readonly<Record<string, string>>;
    };

/** Normalize built-in `ai_team` bus MCP + extra external MCP servers with resolved `env:` refs. */
export function resolveMcpServerEntries(options: {
  readonly mcpEndpoint: string;
  readonly turnToken: string;
  readonly extraMcpServers?: readonly ExternalMcpServerConfig[];
  readonly sourceEnv?: NodeJS.ProcessEnv;
}): ResolvedMcpServerEntry[] {
  const sourceEnv = options.sourceEnv ?? process.env;
  const out: ResolvedMcpServerEntry[] = [];

  if (options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://")) {
    out.push({
      serverId: "ai_team",
      transport: "streamable_http",
      url: options.mcpEndpoint,
      headers: { Authorization: `Bearer ${options.turnToken}` },
    });
  }

  for (const srv of options.extraMcpServers ?? []) {
    if (srv.transport === "streamable_http" && srv.url) {
      out.push({
        serverId: srv.server_id,
        transport: "streamable_http",
        url: srv.url,
        headers: resolveSecretEnvRefs(srv.header_refs ?? {}, sourceEnv),
      });
    } else if (srv.transport === "stdio" && srv.command) {
      out.push({
        serverId: srv.server_id,
        transport: "stdio",
        command: srv.command,
        args: [...srv.args],
        cwd: srv.cwd || undefined,
        env: resolveSecretEnvRefs(srv.env_refs ?? {}, sourceEnv),
      });
    }
  }
  return out;
}

const PLATFORM_TO_SHORT_PREFIX: Readonly<Record<string, string>> = {
  deepseek_harness: "dsh",
  claude_code: "claude",
  codex_cli: "codex",
  openai_compatible: "openai",
  mock: "mock",
};

const PREFIX_TO_PLATFORM: Readonly<Record<string, string>> = {
  dsh: "deepseek_harness",
  deepseek_harness: "deepseek_harness",
  openai: "openai_compatible",
  openai_compatible: "openai_compatible",
  claude: "claude_code",
  claude_code: "claude_code",
  codex: "codex_cli",
  codex_cli: "codex_cli",
};

export interface ParsedDynamicSlot {
  readonly platform: string;
  readonly providerId: string;
  readonly modelId: string;
}

export function formatDynamicSlotId(platform: string, providerId: string, modelId: string): string {
  return `${PLATFORM_TO_SHORT_PREFIX[platform] ?? platform}:${providerId}/${modelId}`;
}

/** Parse dynamic `<prefix>:<provider>/<model>` slot IDs (supports both short and full prefixes). */
export function parseDynamicSlotId(slotId: string): ParsedDynamicSlot | null {
  const colonIdx = slotId.indexOf(":");
  if (colonIdx <= 0) return null;
  const rawPrefix = slotId.slice(0, colonIdx).trim();
  const rest = slotId.slice(colonIdx + 1).trim();
  const slashIdx = rest.indexOf("/");
  if (slashIdx <= 0) return null;
  const providerId = rest.slice(0, slashIdx).trim();
  const modelId = rest.slice(slashIdx + 1).trim();
  if (!rawPrefix || !providerId || !modelId) return null;

  const platform = PREFIX_TO_PLATFORM[rawPrefix];
  return platform ? { platform, providerId, modelId } : null;
}

/** Spawn a CLI command portably (`shell: false`, `windowsHide: true`, Electron `.cmd` unwrapping). */
export function spawnPortable(
  command: string,
  args: readonly string[],
  options?: {
    readonly cwd?: string;
    readonly envOverlay?: Readonly<Record<string, string>>;
    readonly stdio?: StdioOptions;
  },
): ChildProcess {
  const spec = resolvePortableSpawn(command, args);
  return spawn(spec.command, [...spec.args], {
    cwd: options?.cwd,
    env: { ...process.env, ...spec.envOverlay, ...options?.envOverlay },
    shell: false,
    windowsHide: true,
    windowsVerbatimArguments: spec.windowsVerbatimArguments,
    stdio: options?.stdio ?? ["pipe", "pipe", "pipe"],
  });
}

/** Probe a CLI executable via `--version` with a bounded timeout. */
export function probeCliHealthcheck(command: string, timeoutMs = 5_000): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const child = spawnPortable(command, ["--version"], { stdio: "ignore" });
    const timer = setTimeout(() => {
      child.kill();
      resolve(false);
    }, timeoutMs);
    child.once("error", () => {
      clearTimeout(timer);
      resolve(false);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
}
