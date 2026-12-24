/** Cross-platform executable discovery and safe Windows `.cmd`/`.bat` spawn resolution. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface PortableSpawnSpec {
  readonly command: string;
  readonly args: readonly string[];
  readonly envOverlay: Readonly<Record<string, string>>;
  readonly windowsVerbatimArguments: boolean;
}

export interface DiscoverDshOptions {
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
  readonly homeDir?: string;
  readonly execPath?: string;
  readonly existsSync?: (target: string) => boolean;
}

/**
 * Discover the DeepSeek Harness CLI (`dsh` / `dsh.cmd`) across Windows, macOS, and Linux
 * without any machine-specific hardcoded paths.
 */
export function discoverDshExecutable(options?: DiscoverDshOptions): string | null {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const homeDir = options?.homeDir ?? os.homedir();
  const execPath = options?.execPath ?? process.execPath;
  const exists = options?.existsSync ?? fs.existsSync;

  const candidates: string[] = [];

  // 1. Explicit user override environment variables
  for (const key of ["DSH_BIN", "DEEPSEEK_HARNESS_CLI"]) {
    const val = env[key]?.trim();
    if (val) candidates.push(val);
  }

  // 2. Relative to current Electron/Node runtime (auto-detects ANY custom DSH install drive/folder)
  if (execPath) {
    const execDir = path.dirname(execPath);
    if (platform === "win32") {
      candidates.push(path.join(execDir, "resources", "runtime", "cli", "bin", "dsh.cmd"));
    } else if (platform === "darwin") {
      candidates.push(path.resolve(execDir, "..", "Resources", "runtime", "cli", "bin", "dsh"));
    } else {
      candidates.push(path.join(execDir, "resources", "runtime", "cli", "bin", "dsh"));
    }
  }

  // 3. System PATH lookup
  const rawPath = env.PATH ?? env.Path ?? "";
  const pathSep = platform === "win32" ? ";" : ":";
  const binNames = platform === "win32" ? ["dsh.cmd", "dsh.exe", "dsh"] : ["dsh"];
  for (const dir of rawPath.split(pathSep)) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const bin of binNames) {
      candidates.push(path.join(trimmed, bin));
    }
  }

  // 4. Standard OS install locations
  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA?.trim() ?? "";
    const programFiles = env.ProgramFiles?.trim() ?? "";
    if (localAppData) {
      candidates.push(
        path.join(localAppData, "Programs", "DeepSeek Harness", "resources", "runtime", "cli", "bin", "dsh.cmd"),
      );
    }
    if (programFiles) {
      candidates.push(
        path.join(programFiles, "DeepSeek Harness", "resources", "runtime", "cli", "bin", "dsh.cmd"),
      );
    }
  } else if (platform === "darwin") {
    candidates.push(
      "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh",
      path.join(homeDir, "Applications", "DeepSeek Harness.app", "Contents", "Resources", "runtime", "cli", "bin", "dsh"),
      "/opt/homebrew/bin/dsh",
      "/usr/local/bin/dsh",
    );
  } else {
    candidates.push(
      "/usr/local/bin/dsh",
      path.join(homeDir, ".local", "bin", "dsh"),
      "/opt/DeepSeek Harness/resources/runtime/cli/bin/dsh",
    );
  }

  const seen = new Set<string>();
  for (const cand of candidates) {
    if (!cand || seen.has(cand)) continue;
    seen.add(cand);
    if (exists(cand)) return cand;
  }
  return null;
}

/**
 * Unwrap a Windows `dsh.cmd` Electron shim directly into its native `.exe` + JS entrypoint
 * so Node 24 can spawn it with `shell: false` (no `EINVAL`, full multi-line prompt fidelity).
 */
export function unwrapElectronCmdShim(
  cmdPath: string,
  options?: {
    readFileSync?: (target: string, enc: BufferEncoding) => string;
    existsSync?: (target: string) => boolean;
  },
): { command: string; prefixArgs: readonly string[]; envOverlay: Readonly<Record<string, string>> } | null {
  const exists = options?.existsSync ?? fs.existsSync;
  const readFile = options?.readFileSync ?? fs.readFileSync;
  if (!exists(cmdPath)) return null;

  let content: string;
  try {
    content = readFile(cmdPath, "utf8");
  } catch {
    return null;
  }

  if (!/ELECTRON_RUN_AS_NODE\s*=\s*1/i.test(content)) {
    return null;
  }

  const cmdDir = path.dirname(path.resolve(cmdPath));
  const lineMatch =
    /"%~dp0([^"]+)"\s+(?:(--expose-internals)\s+)?"%~dp0([^"]+)"\s+%\*/i.exec(content);
  if (!lineMatch?.[1] || !lineMatch[3]) {
    return null;
  }

  const exeRel = lineMatch[1].replace(/^[\\/]+/, "");
  const flag = lineMatch[2];
  const scriptRel = lineMatch[3].replace(/^[\\/]+/, "");
  const resolvedExe = path.resolve(cmdDir, exeRel);
  const resolvedScript = path.resolve(cmdDir, scriptRel);

  if (!exists(resolvedExe)) {
    return null;
  }

  const prefixArgs = flag ? [flag, resolvedScript] : [resolvedScript];
  return {
    command: resolvedExe,
    prefixArgs,
    envOverlay: { ELECTRON_RUN_AS_NODE: "1" },
  };
}

function quoteCmdToken(token: string, isBareCommand: boolean): string {
  const cleaned = token.replace(/[\r\n\0]/g, " ");
  if (isBareCommand && /^[A-Za-z0-9._-]+$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[A-Za-z0-9._:/\\=-]+$/.test(cleaned)) {
    return cleaned;
  }
  const escaped = cleaned.replace(/"/g, '""');
  return `"${escaped}"`;
}

function resolveBareWindowsCommand(
  command: string,
  env: NodeJS.ProcessEnv,
  exists: (target: string) => boolean,
): string {
  if (/[\\/]/.test(command) || /\.[a-z0-9]+$/i.test(command)) {
    return command;
  }
  const rawPath = env.PATH ?? env.Path ?? "";
  const exts = [".exe", ".com", ".cmd", ".bat"];
  for (const dir of rawPath.split(";")) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const ext of exts) {
      const candidate = path.join(trimmed, `${command}${ext}`);
      if (exists(candidate)) {
        return candidate;
      }
    }
  }
  return command;
}

/**
 * Resolve a command & argv for cross-platform `child_process.spawn(..., { shell: false })`.
 * - Resolves bare `"dsh"` via `discoverDshExecutable()`.
 * - On Windows, resolves bare PATH commands (`npm`, `pnpm`, `npx`, etc.) and handles
 *   `.cmd`/`.bat` shims safely without triggering Node 24 `EINVAL`.
 */
export function resolvePortableSpawn(
  command: string,
  args: readonly string[],
  options?: DiscoverDshOptions & {
    readFileSync?: (target: string, enc: BufferEncoding) => string;
  },
): PortableSpawnSpec {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const exists = options?.existsSync ?? fs.existsSync;

  let resolvedCommand = command;
  if (command === "dsh" || command === "dsh.cmd") {
    const discovered = discoverDshExecutable(options);
    if (discovered) {
      resolvedCommand = discovered;
    }
  } else if (platform === "win32") {
    resolvedCommand = resolveBareWindowsCommand(command, env, exists);
  }

  if (platform === "win32" && /\.(cmd|bat)$/i.test(resolvedCommand)) {
    const unwrapped = unwrapElectronCmdShim(resolvedCommand, {
      existsSync: options?.existsSync,
      readFileSync: options?.readFileSync,
    });
    if (unwrapped) {
      return {
        command: unwrapped.command,
        args: [...unwrapped.prefixArgs, ...args],
        envOverlay: unwrapped.envOverlay,
        windowsVerbatimArguments: false,
      };
    }

    const comSpec = env.ComSpec?.trim() || "cmd.exe";
    const cmdTokens = [
      quoteCmdToken(resolvedCommand, true),
      ...args.map((a) => quoteCmdToken(a, false)),
    ];
    return {
      command: comSpec,
      args: ["/d", "/s", "/c", `"${cmdTokens.join(" ")}"`],
      envOverlay: {},
      windowsVerbatimArguments: true,
    };
  }

  return {
    command: resolvedCommand,
    args: [...args],
    envOverlay: {},
    windowsVerbatimArguments: false,
  };
}
