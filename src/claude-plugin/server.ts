#!/usr/bin/env node
/**
 * Official Claude Code Plugin MCP Server entrypoint (`harness-team`).
 * Reuses the full 14-tool orchestration server + SSE live workbench while defaulting
 * first-run model auto-discovery to the user's signed-in Claude Code host model.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { runCodexPluginMcpServer } from "../codex-plugin/server.js";

export async function runClaudePluginMcpServer(configDir?: string): Promise<void> {
  return runCodexPluginMcpServer(configDir, { preferredPlatform: "claude_code" });
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runClaudePluginMcpServer(process.env.AI_TEAM_CONFIG_DIR).catch((err) => {
    process.stderr.write(`Claude Code plugin MCP fatal error: ${String(err)}\n`);
    process.exitCode = 1;
  });
}
