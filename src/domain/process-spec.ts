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

function collectEnvCandidates(env: NodeJS.ProcessEnv, keys: readonly string[]): string[] {
  const out: string[] = [];
  for (const key of keys) {
    const val = env[key]?.trim();
    if (val) out.push(val);
  }
  return out;
}

function collectPathCandidates(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  binNames: readonly string[],
): string[] {
  const rawPath = env.PATH ?? env.Path ?? "";
  const sep = platform === "win32" ? ";" : ":";
  const out: string[] = [];
  for (const dir of rawPath.split(sep)) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const bin of binNames) out.push(path.join(trimmed, bin));
  }
  return out;
}

function firstExistingCandidate(
  candidates: readonly string[],
  exists: (target: string) => boolean,
): string | null {
  const seen = new Set<string>();
  for (const cand of candidates) {
    if (!cand || seen.has(cand)) continue;
    seen.add(cand);
    if (exists(cand)) return cand;
  }
  return null;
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

  const candidates: string[] = collectEnvCandidates(env, ["DSH_BIN", "DEEPSEEK_HARNESS_CLI"]);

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
  candidates.push(
    ...collectPathCandidates(
      env,
      platform,
      platform === "win32" ? ["dsh.cmd", "dsh.exe", "dsh"] : ["dsh"],
    ),
  );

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

  return firstExistingCandidate(candidates, exists);
}

export interface DiscoverCodexOptions {
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
  readonly homeDir?: string;
  readonly existsSync?: (target: string) => boolean;
  readonly readFileSync?: (target: string, enc: BufferEncoding) => string;
  readonly readdirSync?: (target: string) => string[];
}

/**
 * Discover the OpenAI Codex CLI (`codex` / `codex.exe`) across Windows (including Codex Desktop App
 * WindowsApps package & `~/.codex/config.toml` `CODEX_CLI_PATH`), macOS, and Linux.
 */
export function discoverCodexExecutable(options?: DiscoverCodexOptions): string | null {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const homeDir = options?.homeDir ?? os.homedir();
  const exists = options?.existsSync ?? fs.existsSync;
  const readFile = options?.readFileSync ?? fs.readFileSync;
  const readDir = options?.readdirSync ?? ((dir: string) => fs.readdirSync(dir));

  const candidates: string[] = collectEnvCandidates(env, ["CODEX_BIN", "CODEX_CLI_PATH"]);

  // 2. Codex Desktop App recorded `CODEX_CLI_PATH` in `~/.codex/config.toml`
  const codexHome = env.CODEX_HOME?.trim() || path.join(homeDir, ".codex");
  const configToml = path.join(codexHome, "config.toml");
  if (exists(configToml)) {
    try {
      const raw = readFile(configToml, "utf8");
      const m = /^\s*CODEX_CLI_PATH\s*=\s*(['"])([^'"]+)\1/m.exec(raw);
      if (m?.[2]?.trim()) {
        const val = m[1] === '"' ? m[2].replace(/\\\\/g, "\\") : m[2];
        candidates.push(val.trim());
      }
    } catch {
      // Ignore unreadable config.toml.
    }
  }

  // 3. System PATH lookup
  candidates.push(
    ...collectPathCandidates(
      env,
      platform,
      platform === "win32" ? ["codex.exe", "codex.cmd", "codex"] : ["codex"],
    ),
  );

  // 4. Standard OS install locations (including Codex Desktop App WindowsApps bundle)
  if (platform === "win32") {
    const programFiles = env.ProgramFiles?.trim() || "C:\\Program Files";
    const winApps = path.join(programFiles, "WindowsApps");
    if (exists(winApps)) {
      try {
        const dirs = readDir(winApps)
          .filter((name) => /^OpenAI\.Codex_\d/i.test(name))
          .sort()
          .reverse();
        for (const dir of dirs) {
          candidates.push(path.join(winApps, dir, "app", "resources", "codex.exe"));
        }
      } catch {
        // WindowsApps directory listing may be restricted on some machines.
      }
    }
    const localAppData = env.LOCALAPPDATA?.trim() ?? "";
    if (localAppData) {
      candidates.push(
        path.join(localAppData, "Programs", "Codex", "resources", "codex.exe"),
        path.join(localAppData, "Microsoft", "WindowsApps", "codex.exe"),
      );
    }
    const appData = env.APPDATA?.trim() ?? "";
    if (appData) {
      candidates.push(path.join(appData, "npm", "codex.cmd"));
    }
  } else if (platform === "darwin") {
    candidates.push(
      "/Applications/Codex.app/Contents/Resources/codex",
      "/Applications/ChatGPT.app/Contents/Resources/codex",
      path.join(homeDir, "Applications", "Codex.app", "Contents", "Resources", "codex"),
      path.join(homeDir, "Applications", "ChatGPT.app", "Contents", "Resources", "codex"),
      "/opt/homebrew/bin/codex",
      "/usr/local/bin/codex",
      path.join(homeDir, ".local", "bin", "codex"),
      path.join(homeDir, ".npm-global", "bin", "codex"),
    );
  } else {
    candidates.push(
      "/usr/local/bin/codex",
      path.join(homeDir, ".local", "bin", "codex"),
      path.join(homeDir, ".npm-global", "bin", "codex"),
    );
  }

  return firstExistingCandidate(candidates, exists);
}

export interface DiscoverClaudeOptions {
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
  readonly homeDir?: string;
  readonly existsSync?: (target: string) => boolean;
}

/**
 * Discover the official Claude Code CLI (`claude` / `claude.exe` / `claude.cmd`)
 * across Windows, macOS, and Linux without machine-specific hardcoded paths.
 */
export function discoverClaudeExecutable(options?: DiscoverClaudeOptions): string | null {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const homeDir = options?.homeDir ?? os.homedir();
  const exists = options?.existsSync ?? fs.existsSync;

  const candidates: string[] = collectEnvCandidates(env, ["CLAUDE_BIN", "CLAUDE_CLI_PATH"]);

  candidates.push(
    ...collectPathCandidates(
      env,
      platform,
      platform === "win32" ? ["claude.exe", "claude.cmd", "claude"] : ["claude"],
    ),
  );

  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA?.trim() ?? "";
    const appData = env.APPDATA?.trim() ?? "";
    candidates.push(path.join(homeDir, ".local", "bin", "claude.exe"));
    if (localAppData) {
      candidates.push(
        path.join(localAppData, "Programs", "claude-code", "claude.exe"),
        path.join(localAppData, "AnthropicClaude", "claude.exe"),
      );
    }
    if (appData) {
      candidates.push(path.join(appData, "npm", "claude.cmd"));
    }
  } else if (platform === "darwin") {
    candidates.push(
      path.join(homeDir, ".local", "bin", "claude"),
      "/opt/homebrew/bin/claude",
      "/usr/local/bin/claude",
      path.join(homeDir, ".npm-global", "bin", "claude"),
    );
  } else {
    candidates.push(
      path.join(homeDir, ".local", "bin", "claude"),
      "/usr/local/bin/claude",
      path.join(homeDir, ".npm-global", "bin", "claude"),
    );
  }

  return firstExistingCandidate(candidates, exists);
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

/**
 * Unwrap a standard npm-generated Windows `.cmd` shim (e.g. `claude.cmd`, `codex.cmd`)
 * directly into `node.exe <cli.js>` so multi-line arguments (like `--append-system-prompt`)
 * bypass `cmd.exe`'s 8,191-char limit and `%VAR%` / metacharacter mangling.
 */
export function unwrapNodeCmdShim(
  cmdPath: string,
  options?: {
    readFileSync?: (target: string, enc: BufferEncoding) => string;
    existsSync?: (target: string) => boolean;
    nodeExecPath?: string;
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

  // Matches standard npm cmd-shim lines like:
  //   "%_prog%"  "%dp0%\node_modules\@anthropic-ai\claude-code\cli.js" %*
  //   "%~dp0\node.exe"  "%~dp0\node_modules\...\bin.mjs" %*
  const match =
    /"(?:%_prog%|%~?dp0%?[\\/]+node(?:\.exe)?|node(?:\.exe)?)"\s+"%~?dp0%?[\\/]+([^"\r\n]+\.(?:c|m)?js)"\s+%\*/i.exec(
      content,
    );
  if (!match?.[1]) return null;

  const cmdDir = path.dirname(path.resolve(cmdPath));
  const scriptRel = match[1].replace(/^[\\/]+/, "");
  const resolvedScript = path.resolve(cmdDir, scriptRel);
  if (!exists(resolvedScript)) return null;

  const siblingNode = path.join(cmdDir, "node.exe");
  const nodeExe = exists(siblingNode) ? siblingNode : (options?.nodeExecPath ?? process.execPath);
  return {
    command: nodeExe,
    prefixArgs: [resolvedScript],
    envOverlay: {},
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
  const bins = [".exe", ".com", ".cmd", ".bat"].map((ext) => `${command}${ext}`);
  return firstExistingCandidate(collectPathCandidates(env, "win32", bins), exists) ?? command;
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
  } else if (command === "codex" || command === "codex.exe" || command === "codex.cmd") {
    const discovered = discoverCodexExecutable(options);
    if (discovered) {
      resolvedCommand = discovered;
    }
  } else if (command === "claude" || command === "claude.exe" || command === "claude.cmd") {
    const discovered = discoverClaudeExecutable(options);
    if (discovered) {
      resolvedCommand = discovered;
    }
  } else if (platform === "win32") {
    resolvedCommand = resolveBareWindowsCommand(command, env, exists);
  }

  if (platform === "win32" && /\.(cmd|bat)$/i.test(resolvedCommand)) {
    const unwrapped =
      unwrapElectronCmdShim(resolvedCommand, {
        existsSync: options?.existsSync,
        readFileSync: options?.readFileSync,
      }) ??
      unwrapNodeCmdShim(resolvedCommand, {
        existsSync: options?.existsSync,
        readFileSync: options?.readFileSync,
        nodeExecPath: options?.execPath,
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
