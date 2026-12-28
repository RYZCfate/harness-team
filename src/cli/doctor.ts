/** Environment & configuration self-check (`ai-team doctor`). */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  discoverClaudeExecutable,
  discoverCodexExecutable,
  discoverDshExecutable,
  resolvePortableSpawn,
} from "../domain/index.js";
import { GitRunner } from "../git-plane/index.js";
import { LayeredConfigStore } from "../runtime/index.js";

export { discoverClaudeExecutable, discoverCodexExecutable, discoverDshExecutable };

export interface DoctorCheck {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface DoctorReport {
  readonly ok: boolean;
  readonly checks: readonly DoctorCheck[];
}

function parseSemverTuple(raw: string): [number, number] | null {
  const m = /(\d+)\.(\d+)/.exec(raw);
  if (!m) return null;
  return [Number(m[1]), Number(m[2])];
}

/** True when Node.js is >= 22.13.0 (LTS with unflagged built-in `node:sqlite`) or 24+. */
export function isSupportedNodeVersion(versionStr: string): boolean {
  const tuple = parseSemverTuple(versionStr);
  if (!tuple) return false;
  return tuple[0] > 22 || (tuple[0] === 22 && tuple[1] >= 13);
}

async function probeCommand(cmd: string, args: readonly string[]): Promise<string | null> {
  const spec = resolvePortableSpawn(cmd, args);
  return new Promise((resolve) => {
    const child = spawn(spec.command, [...spec.args], {
      env: { ...process.env, ...spec.envOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill();
      resolve(null);
    }, 5000);
    child.stdout?.on("data", (c: Buffer) => chunks.push(c));
    child.once("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      resolve(code === 0 ? Buffer.concat(chunks).toString("utf8").trim() : null);
    });
  });
}

export async function runDoctor(options?: {
  configStore?: LayeredConfigStore;
  repoRoot?: string;
}): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];

  // 1. Node.js >= 22.13.0 (LTS) + built-in node:sqlite
  const nodeVer = process.versions.node;
  checks.push({
    name: "node_version",
    ok: isSupportedNodeVersion(nodeVer),
    detail: `Node.js v${nodeVer} (requires >= 22.13.0 LTS)`,
  });

  try {
    const sqliteMod = await import("node:sqlite");
    const hasDb = typeof sqliteMod.DatabaseSync === "function";
    checks.push({
      name: "node_sqlite",
      ok: hasDb,
      detail: hasDb ? "Built-in node:sqlite available (zero native addons)" : "DatabaseSync missing",
    });
  } catch (err) {
    checks.push({ name: "node_sqlite", ok: false, detail: String(err) });
  }

  // 2. Git >= 2.38 via GitRunner (honoring git-plane single-boundary rule)
  try {
    const runner = new GitRunner();
    const res = await runner.run(["--version"], { cwd: options?.repoRoot ?? process.cwd() });
    const verStr = res.stdout.trim();
    const tuple = parseSemverTuple(verStr);
    const gitOk = tuple !== null && (tuple[0] > 2 || (tuple[0] === 2 && tuple[1] >= 38));
    checks.push({
      name: "git_version",
      ok: gitOk,
      detail: `${verStr} (requires >= 2.38)`,
    });
  } catch (err) {
    checks.push({ name: "git_version", ok: false, detail: `Git check failed: ${String(err)}` });
  }

  // 3. Layered JSON config & zero-plaintext-secret audit
  const store = options?.configStore ?? new LayeredConfigStore();
  try {
    const globalCfg = store.loadGlobalConfig();
    const effProfile = store.loadProfile(options?.repoRoot);
    checks.push({
      name: "config_validation",
      ok: true,
      detail: `Valid schema (${store.globalConfigPath}); isolation=${effProfile.policy.isolation_mode}, slots=${globalCfg.slots.length}`,
    });
  } catch (err) {
    checks.push({
      name: "config_validation",
      ok: false,
      detail: `Invalid config: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 4. Optional DeepSeek Harness CLI & built plugin bundle check (advisory, non-fatal for headless MCP)
  const dshPath = discoverDshExecutable();
  const dshVer = dshPath ? await probeCommand(dshPath, ["--version"]) : null;
  checks.push({
    name: "dsh_cli_optional",
    ok: true,
    detail: dshPath
      ? `Found DeepSeek Harness CLI at ${dshPath}${dshVer ? ` (${dshVer})` : ""}`
      : "DeepSeek Harness CLI not detected (OK for Claude Code / Codex / Linux stdio MCP)",
  });

  const here = path.dirname(fileURLToPath(import.meta.url));
  const bundleDir = path.resolve(here, "..", "dsh-plugin");
  const hasBundle =
    fs.existsSync(path.join(bundleDir, "index.js")) &&
    fs.existsSync(path.join(bundleDir, "client.js"));
  checks.push({
    name: "dsh_plugin_bundle",
    ok: true,
    detail: hasBundle
      ? `DSH single-process bundle ready at ${bundleDir}`
      : "DSH bundle not built yet (run `pnpm --dir ts run build:dsh-plugin`)",
  });

  const codexPath = discoverCodexExecutable();
  const codexVer = codexPath ? await probeCommand(codexPath, ["--version"]) : null;
  checks.push({
    name: "codex_cli_optional",
    ok: true,
    detail: codexPath
      ? `Found Codex CLI at ${codexPath}${codexVer ? ` (${codexVer})` : ""}`
      : "Codex CLI / Desktop App not detected",
  });

  const codexBundleDir = path.resolve(here, "..", "codex-marketplace");
  const hasCodexBundle = fs.existsSync(
    path.join(codexBundleDir, "plugins", "harness-team", "server", "codex-mcp.mjs"),
  );
  checks.push({
    name: "codex_plugin_bundle",
    ok: true,
    detail: hasCodexBundle
      ? `Codex App plugin bundle ready at ${codexBundleDir}`
      : "Codex bundle not built yet (run `pnpm --dir ts run build:codex-plugin`)",
  });

  const claudePath = discoverClaudeExecutable();
  const claudeVer = claudePath ? await probeCommand(claudePath, ["--version"]) : null;
  checks.push({
    name: "claude_cli_optional",
    ok: true,
    detail: claudePath
      ? `Found Claude Code CLI at ${claudePath}${claudeVer ? ` (${claudeVer})` : ""}`
      : "Claude Code CLI not detected",
  });

  const claudeBundleDir = path.resolve(here, "..", "claude-marketplace");
  const hasClaudeBundle = fs.existsSync(
    path.join(claudeBundleDir, "plugins", "claude-code", "server", "claude-mcp.mjs"),
  );
  checks.push({
    name: "claude_plugin_bundle",
    ok: true,
    detail: hasClaudeBundle
      ? `Claude Code plugin bundle ready at ${claudeBundleDir}`
      : "Claude Code bundle not built yet (run `pnpm --dir ts run build:claude-plugin`)",
  });

  const ok = checks.every((c) => c.ok);
  return { ok, checks };
}
