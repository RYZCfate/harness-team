#!/usr/bin/env node
/** Dedicated CLI entrypoint for the bundled Claude Code Plugin MCP server (`claude-mcp.mjs`). */

import { runClaudePluginMcpServer } from "./server.js";

runClaudePluginMcpServer(process.env.AI_TEAM_CONFIG_DIR).catch((err) => {
  process.stderr.write(`Claude Code plugin MCP fatal error: ${String(err)}\n`);
  process.exitCode = 1;
});
