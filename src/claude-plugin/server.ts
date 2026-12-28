/**
 * Official Claude Code Plugin MCP Server launcher (`harness-team`).
 * Reuses the full 14-tool orchestration server + SSE live workbench while defaulting
 * first-run model auto-discovery to the user's signed-in Claude Code host model.
 */

import { runCodexPluginMcpServer } from "../codex-plugin/server.js";

export async function runClaudePluginMcpServer(configDir?: string): Promise<void> {
  return runCodexPluginMcpServer(configDir, { preferredPlatform: "claude_code" });
}
