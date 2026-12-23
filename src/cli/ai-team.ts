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
import path from "node:path";
import { fileURLToPath } from "node:url";

import { resolvePortableSpawn } from "../domain/index.js";
import { LayeredConfigStore } from "../runtime/index.js";
import { discoverDshExecutable, runDoctor } from "./doctor.js";
import { runStdioMcpServer } from "./stdio-mcp.js";

function readFlag(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

export async function runCli(argv: readonly string[]): Promise<number> {
  const [cmd, sub, ...rest] = argv;
  const allArgs = argv;
  const configDir = readFlag(allArgs, "--config-dir") ?? process.env.AI_TEAM_CONFIG_DIR;
  const configStore = new LayeredConfigStore(configDir);

  if (!cmd || cmd === "-h" || cmd === "--help") {
    console.log(
      [
        "ai-team v2.0 (TypeScript / Node 24)",
        "",
        "Commands:",
        "  ai-team doctor                                 Verify Node 24, node:sqlite, Git, and config",
        "  ai-team config show [--repo <path>]            Print effective layered JSON configuration",
        "  ai-team config apply --json '<json>'           Validate & apply partial config patch",
        "  ai-team install-dsh [--dsh <path>]             Register built TS v2 plugin into DeepSeek Harness",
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
      console.error(`DSH plugin bundle not found at ${bundleDir}. Run \`pnpm run build:dsh-plugin\` first.`);
      return 1;
    }
    const dshBin = readFlag(allArgs, "--dsh") ?? discoverDshExecutable();
    if (!dshBin) {
      console.error("DeepSeek Harness CLI (`dsh`) not found. Pass `--dsh <path-to-dsh>`.");
      return 1;
    }
    const spec = resolvePortableSpawn(dshBin, ["plugin", "--profile", "desktop", "add", bundleDir]);
    const code = await new Promise<number>((resolve) => {
      const child = spawn(spec.command, [...spec.args], {
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: "inherit",
      });
      child.once("error", () => resolve(1));
      child.once("close", (c) => resolve(c ?? 1));
    });
    return code;
  }

  if (cmd === "mcp") {
    void rest;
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
