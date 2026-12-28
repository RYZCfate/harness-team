#!/usr/bin/env node
/** Dedicated CLI entrypoint for the bundled Codex App Plugin MCP server (`codex-mcp.mjs`). */

import { runCodexPluginMcpServer } from "./server.js";

runCodexPluginMcpServer(process.env.AI_TEAM_CONFIG_DIR).catch((err) => {
  process.stderr.write(`Codex plugin MCP fatal error: ${String(err)}\n`);
  process.exitCode = 1;
});
