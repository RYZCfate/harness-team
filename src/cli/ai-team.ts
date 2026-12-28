#!/usr/bin/env node
/**
 * `ai-team` unified CLI for headless Linux/macOS/Windows:
 * - `ai-team doctor`
 * - `ai-team config show [--repo <path>]`
 * - `ai-team config apply --json '<patch>' [--scope global|project] [--repo <path>]`
 * - `ai-team install-dsh [--dsh <path-to-dsh>]`
 * - `ai-team mcp` (starts universal stdio MCP server)
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { resolvePortableSpawn } from "../domain/index.js";
import { LayeredConfigStore } from "../runtime/index.js";
import {
  discoverClaudeExecutable,
  discoverCodexExecutable,
  discoverDshExecutable,
  runDoctor,
} from "./doctor.js";
import { runStdioMcpServer } from "./stdio-mcp.js";

function spawnPassthrough(bin: string, args: readonly string[]): Promise<number> {
  const spec = resolvePortableSpawn(bin, args);
  return new Promise<number>((resolve) => {
    const child = spawn(spec.command, [...spec.args], {
      env: { ...process.env, ...spec.envOverlay },
      shell: false,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: "inherit",
    });
    child.once("error", () => resolve(1));
    child.once("close", (c) => resolve(c ?? 1));
  });
}

function readFlag(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

/** Safely ensure `[features] enable_mcp_apps = true` in `~/.codex/config.toml` without duplicate sections. */
export function ensureCodexMcpAppsEnabled(codexHome?: string): string {
  const homeDir = codexHome?.trim() || process.env.CODEX_HOME?.trim() || path.join(os.homedir(), ".codex");
  fs.mkdirSync(homeDir, { recursive: true });
  const cfgPath = path.join(homeDir, "config.toml");
  const raw = fs.existsSync(cfgPath) ? fs.readFileSync(cfgPath, "utf8") : "";
  if (/^\s*enable_mcp_apps\s*=\s*true\b/m.test(raw)) {
    return cfgPath;
  }
  let next: string;
  if (/^\s*enable_mcp_apps\s*=\s*false\b/m.test(raw)) {
    next = raw.replace(/^\s*enable_mcp_apps\s*=\s*false\b/m, "enable_mcp_apps = true");
  } else if (/^\[features\]\s*$/m.test(raw)) {
    next = raw.replace(/^\[features\]\s*$/m, "[features]\nenable_mcp_apps = true");
  } else {
    const sep = raw.length > 0 && !raw.endsWith("\n") ? "\n\n" : raw.length > 0 ? "\n" : "";
    next = `${raw}${sep}[features]\nenable_mcp_apps = true\n`;
  }
  fs.writeFileSync(cfgPath, next, "utf8");
  return cfgPath;
}

export async function runCli(argv: readonly string[]): Promise<number> {
  const [cmd, sub] = argv;
  const allArgs = argv;
  const configDir = readFlag(allArgs, "--config-dir") ?? process.env.AI_TEAM_CONFIG_DIR;
  const configStore = new LayeredConfigStore(configDir);

  if (!cmd || cmd === "-h" || cmd === "--help") {
    console.log(
      [
        "ai-team v2.5.0 (TypeScript / Node 22.13+ LTS)",
        "",
        "Commands:",
        "  ai-team doctor                                 Verify Node 22.13+, node:sqlite, Git, and config",
        "  ai-team config show [--repo <path>]            Print effective layered JSON configuration",
        "  ai-team config apply --json '<json>'           Validate & apply partial config patch",
        "  ai-team install-dsh [--dsh <path>]             Register built TS v2 plugin into DeepSeek Harness",
        "  ai-team install-codex [--codex <path>]         Register built Codex App plugin marketplace & install",
        "  ai-team install-claude [--claude <path>]       Register built Claude Code plugin marketplace & install",
        "  ai-team console [--port <port>]                Launch standalone 127.0.0.1 visual Config & Live Room UI",
        "  ai-team demo [--port <port>] [--no-open]       Launch $0 interactive multi-agent demo in a temp Git repo",
        "  ai-team mcp                                    Start universal stdio MCP server (Claude/Codex/Linux)",
      ].join("\n"),
    );
    return 0;
  }

  if (cmd === "doctor") {
    const repo = readFlag(allArgs, "--repo");
    const report = await runDoctor({ configStore, repoRoot: repo });
    console.log(JSON.stringify(report, null, 2));
    return report.ok ? 0 : 1;
  }

  if (cmd === "config") {
    const repo = readFlag(allArgs, "--repo");
    if (sub === "show" || !sub) {
      const globalCfg = configStore.loadGlobalConfig();
      const effectiveProfile = configStore.loadProfile(repo);
      console.log(
        JSON.stringify(
          {
            global_path: configStore.globalConfigPath,
            global: globalCfg,
            effective_profile: effectiveProfile,
          },
          null,
          2,
        ),
      );
      return 0;
    }
    if (sub === "apply") {
      const rawJson = readFlag(allArgs, "--json");
      if (!rawJson) {
        console.error("Missing required flag: --json '<patch>'");
        return 1;
      }
      const scope = readFlag(allArgs, "--scope") === "project" ? "project" : "global";
      const patch = JSON.parse(rawJson) as Record<string, unknown>;
      const saved = configStore.applyPatch(patch, { scope, repoRoot: repo });
      console.log(JSON.stringify({ ok: true, scope, config: saved }, null, 2));
      return 0;
    }
    console.error(`Unknown config subcommand: ${sub}`);
    return 1;
  }

  if (cmd === "install-dsh") {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const bundleDir = path.resolve(here, "..", "dsh-plugin");
    if (!fs.existsSync(path.join(bundleDir, "index.js"))) {
      console.error(`DSH plugin bundle not found at ${bundleDir}. Run \`pnpm --dir ts run build:dsh-plugin\` first.`);
      return 1;
    }
    const dshBin = readFlag(allArgs, "--dsh") ?? discoverDshExecutable();
    if (!dshBin) {
      console.error("DeepSeek Harness CLI (`dsh`) not found. Pass `--dsh <path-to-dsh>`.");
      return 1;
    }
    return spawnPassthrough(dshBin, ["plugin", "--profile", "desktop", "add", bundleDir]);
  }

  if (cmd === "install-codex") {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const bundleDir = path.resolve(here, "..", "codex-marketplace");
    const serverPath = path.join(bundleDir, "plugins", "harness-team", "server", "codex-mcp.mjs");
    if (!fs.existsSync(serverPath)) {
      console.error(
        `Codex plugin bundle not found at ${bundleDir}. Run \`pnpm --dir ts run build:codex-plugin\` first.`,
      );
      return 1;
    }
    const codexBin = readFlag(allArgs, "--codex") ?? discoverCodexExecutable();
    if (!codexBin) {
      console.error("Codex CLI (`codex.exe` / `codex`) not found. Pass `--codex <path-to-codex>`.");
      return 1;
    }
    // Pin `.mcp.json` command to the verified local Node 24 executable so macOS/Linux GUI apps
    // (which often lack Homebrew/nvm in PATH) and Windows custom Node installs never hit ENOENT.
    const mcpJsonPath = path.join(bundleDir, "plugins", "harness-team", ".mcp.json");
    if (fs.existsSync(mcpJsonPath)) {
      try {
        const mcpDoc = JSON.parse(fs.readFileSync(mcpJsonPath, "utf8")) as {
          mcpServers?: Record<string, { command?: string }>;
        };
        if (mcpDoc.mcpServers?.["harness-team"]) {
          mcpDoc.mcpServers["harness-team"].command = process.execPath;
          fs.writeFileSync(mcpJsonPath, `${JSON.stringify(mcpDoc, null, 2)}\n`, "utf8");
        }
      } catch {
        // Keep existing `.mcp.json` if unreadable.
      }
    }
    // Idempotent reinstall: remove legacy `harness-team-local` or existing `harness-team`
    await spawnPassthrough(codexBin, ["plugin", "remove", "harness-team@harness-team-local"]);
    await spawnPassthrough(codexBin, ["plugin", "marketplace", "remove", "harness-team-local"]);
    await spawnPassthrough(codexBin, ["plugin", "remove", "harness-team@harness-team"]);
    await spawnPassthrough(codexBin, ["plugin", "marketplace", "remove", "harness-team"]);
    const mktCode = await spawnPassthrough(codexBin, ["plugin", "marketplace", "add", bundleDir]);
    if (mktCode !== 0) return mktCode;
    const addCode = await spawnPassthrough(codexBin, [
      "plugin",
      "add",
      "harness-team@harness-team",
      "--json",
    ]);
    if (addCode !== 0) return addCode;
    if (allArgs.includes("--enable-mcp-apps")) {
      const cfgPath = ensureCodexMcpAppsEnabled();
      console.log(`Enabled [features] enable_mcp_apps = true in ${cfgPath}`);
    }
    return 0;
  }

  if (cmd === "install-claude") {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const bundleDir = path.resolve(here, "..", "claude-marketplace");
    const serverPath = path.join(bundleDir, "plugins", "claude-code", "server", "claude-mcp.mjs");
    if (!fs.existsSync(serverPath)) {
      console.error(
        `Claude Code plugin bundle not found at ${bundleDir}. Run \`pnpm --dir ts run build:claude-plugin\` first.`,
      );
      return 1;
    }
    const claudeBin = readFlag(allArgs, "--claude") ?? discoverClaudeExecutable();
    if (!claudeBin) {
      console.error("Claude Code CLI (`claude` / `claude.exe`) not found. Pass `--claude <path-to-claude>`.");
      return 1;
    }
    // Pin `.mcp.json` command to verified local Node 24 executable for non-interactive shells.
    const mcpJsonPath = path.join(bundleDir, "plugins", "claude-code", ".mcp.json");
    if (fs.existsSync(mcpJsonPath)) {
      try {
        const mcpDoc = JSON.parse(fs.readFileSync(mcpJsonPath, "utf8")) as {
          mcpServers?: Record<string, { command?: string }>;
        };
        if (mcpDoc.mcpServers?.["harness-team"]) {
          mcpDoc.mcpServers["harness-team"].command = process.execPath;
          fs.writeFileSync(mcpJsonPath, `${JSON.stringify(mcpDoc, null, 2)}\n`, "utf8");
        }
      } catch {
        // Keep existing `.mcp.json` if unreadable.
      }
    }
    await spawnPassthrough(claudeBin, ["plugin", "uninstall", "harness-team@harness-team"]);
    await spawnPassthrough(claudeBin, ["plugin", "marketplace", "remove", "harness-team"]);
    const mktCode = await spawnPassthrough(claudeBin, ["plugin", "marketplace", "add", bundleDir]);
    if (mktCode !== 0) return mktCode;
    return spawnPassthrough(claudeBin, ["plugin", "install", "harness-team@harness-team"]);
  }

  if (cmd === "console") {
    const portArg = readFlag(allArgs, "--port");
    const port = portArg && Number.isFinite(Number(portArg)) ? Number(portArg) : 47892;
    try {
      const health = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (health.ok) {
        console.log(`AI Team visual console already running at http://127.0.0.1:${port}/?tab=settings`);
        return 0;
      }
    } catch {
      // Not yet listening; start a fresh local console below.
    }
    const { CodexPluginMcpServer } = await import("../codex-plugin/index.js");
    configStore.ensureHostDefaultModel("codex_cli");
    const srv = new CodexPluginMcpServer({ configStore });
    const url = await srv.startLocalConsole(port);
    console.log(`AI Team visual console running at ${url}/?tab=settings`);
    console.log(`Live Collaboration Room: ${url}/?tab=room`);
    await new Promise<void>((resolve) => {
      const stop = () => {
        void srv.close().finally(() => resolve());
      };
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
    return 0;
  }

  if (cmd === "demo") {
    const portArg = readFlag(allArgs, "--port");
    const port = portArg && Number.isFinite(Number(portArg)) ? Number(portArg) : 47892;
    const openBrowser = !allArgs.includes("--no-open");
    const { startInteractiveDemo } = await import("./demo-runner.js");
    const handle = await startInteractiveDemo({ port, openBrowser });
    console.log("");
    console.log("Harness Team interactive demo is live ($0 API cost, isolated temp Git repo):");
    console.log(`  Workbench: ${handle.roomUrl}`);
    console.log(`  Temp repo: ${handle.repoDir}`);
    console.log("  Try: inspect the Work-Progress Group Chat, click any Agent card, review the PR Diff, or click '打回返工修改'!");
    console.log("  Press Ctrl+C to stop and clean up the temporary repo.");
    await new Promise<void>((resolve) => {
      const stop = () => {
        void handle.close().finally(() => resolve());
      };
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
    return 0;
  }

  if (cmd === "mcp") {
    await runStdioMcpServer(configDir);
    return 0;
  }

  console.error(`Unknown command: ${cmd}`);
  return 1;
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    });
}
