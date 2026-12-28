/** Bundle official Claude Code Plugin & Marketplace into `ts/dist/claude-marketplace/` (or `--out <dir>`). */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const outIdx = process.argv.indexOf("--out");
const MARKET_ROOT =
  outIdx >= 0 && process.argv[outIdx + 1]
    ? path.resolve(process.argv[outIdx + 1])
    : path.join(PROJECT_ROOT, "dist", "claude-marketplace");
const PLUGIN_ROOT = path.join(MARKET_ROOT, "plugins", "claude-code");
const isCustomOut = outIdx >= 0;

if (!isCustomOut) {
  fs.rmSync(MARKET_ROOT, { recursive: true, force: true });
} else {
  fs.rmSync(PLUGIN_ROOT, { recursive: true, force: true });
}
fs.mkdirSync(path.join(MARKET_ROOT, ".claude-plugin"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, ".claude-plugin"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, "skills", "harness-team"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, "server"), { recursive: true });

// 1. Single-file Node 24 esbuild bundle for the Claude Code MCP server
await esbuild.build({
  entryPoints: [path.join(PROJECT_ROOT, "src", "claude-plugin", "server.ts")],
  outfile: path.join(PLUGIN_ROOT, "server", "claude-mcp.mjs"),
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  external: ["node:*"],
});

// 2. Official Claude Code Marketplace catalog (`.claude-plugin/marketplace.json`)
const marketplace = {
  name: "harness-team",
  owner: {
    name: "RYZCfate",
    url: "https://github.com/RYZCfate/harness-team",
  },
  metadata: {
    description:
      "Isolated multi-agent engineering team for Claude Code: real Git Worktrees, PreToolUse ScopeGuard hooks, hidden tests, QA sign-off, live group chat, per-agent control, and PR diff/rework.",
    version: "2.4.0",
  },
  plugins: [
    {
      name: "harness-team",
      source: "./plugins/claude-code",
      description:
        "Isolated multi-agent dev team for Claude Code with Git Worktrees, PreToolUse ScopeGuard, hidden test verification, QA sign-off, work-progress group chat, and PR diff & rework.",
      version: "2.4.0",
      author: {
        name: "RYZCfate",
        url: "https://github.com/RYZCfate/harness-team",
      },
      homepage: "https://github.com/RYZCfate/harness-team",
      repository: "https://github.com/RYZCfate/harness-team",
      license: "MIT",
      category: "developer-tools",
      keywords: [
        "multi-agent",
        "claude-code",
        "git-worktree",
        "scope-guard",
        "qa",
        "code-review",
        "mcp",
      ],
    },
  ],
};
fs.writeFileSync(
  path.join(MARKET_ROOT, ".claude-plugin", "marketplace.json"),
  `${JSON.stringify(marketplace, null, 2)}\n`,
  "utf8",
);

// 3. Official Claude Code Plugin manifest (`plugins/claude-code/.claude-plugin/plugin.json`)
const pluginManifest = {
  name: "harness-team",
  displayName: "Harness Team (AI Team 协作室)",
  version: "2.4.0",
  description:
    "Isolated multi-agent engineering orchestration for Claude Code: Git Worktrees, official PreToolUse ScopeGuard hooks, hidden Shadow Verification, independent QA, live group chat, and clean main delivery.",
  author: {
    name: "RYZCfate",
    url: "https://github.com/RYZCfate/harness-team",
  },
  homepage: "https://github.com/RYZCfate/harness-team",
  repository: "https://github.com/RYZCfate/harness-team",
  license: "MIT",
  keywords: [
    "multi-agent",
    "ai-team",
    "claude-code-plugin",
    "worktree",
    "git-isolation",
    "qa",
    "code-review",
  ],
};
fs.writeFileSync(
  path.join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"),
  `${JSON.stringify(pluginManifest, null, 2)}\n`,
  "utf8",
);

// 4. Official Claude Code `.mcp.json` using `${CLAUDE_PLUGIN_ROOT}`
const mcpConfig = {
  mcpServers: {
    "harness-team": {
      command: "node",
      args: ["${CLAUDE_PLUGIN_ROOT}/server/claude-mcp.mjs"],
    },
  },
};
fs.writeFileSync(
  path.join(PLUGIN_ROOT, ".mcp.json"),
  `${JSON.stringify(mcpConfig, null, 2)}\n`,
  "utf8",
);

// 5. Native Claude Code Skill (`skills/harness-team/SKILL.md`)
const skillMd = `---
name: harness-team
description: Orchestrate an isolated multi-agent engineering team in Claude Code (Architect, parallel module Developers in Git Worktrees with PreToolUse ScopeGuard hooks, hidden Shadow Verification, independent QA, Reviewer, live Work-Progress Group Chat, and human-approved main delivery).
---

# Harness Team — Isolated Multi-Agent Engineering Team for Claude Code

Use this skill whenever the user wants multi-agent parallel coding, Git Worktree module isolation, hidden anti-cheating test verification, independent QA sign-off, per-agent control, or wants to open/configure the visual AI Team Workbench.

## Core Workflow

1. **Open Visual Workbench & Configure Team**:
   - Call \`ai_team_open_room\` whenever the user wants to configure agent counts, per-module developer counts, Claude Code / Codex / DeepSeek models, \`--effort\` reasoning levels, or per-agent Plugins / MCP / Skills.
   - Share the clickable local workbench URLs (\`settings_url\` and \`room_url\`, e.g. \`http://127.0.0.1:47892/?tab=room\`) in your reply.
   - You can also inspect or modify settings directly via \`ai_team_list_models\`, \`ai_team_inventory\`, \`ai_team_get_config\`, and \`ai_team_configure\` (never write plaintext API keys — only \`env:VAR_NAME\`).
2. **Start Isolated Multi-Agent Execution**:
   - Call \`ai_team_start\` with the target Git repo path and user goal (default \`background: false\` streams narrated progress and pauses cleanly at human checkpoints).
   - When \`openDecisions\` contains \`plan_approval\`, **never approve on the user's behalf**: clearly present the proposed module boundaries, \`depends_on\` graph, and verification command, then call \`ai_team_decide\` (optionally passing \`module_overrides\` and \`verification_command\`) after the user decides.
3. **Free Per-Agent Control, Work-Progress Group Chat & PR Diff Rework**:
   - Call \`ai_team_status\` to show real-time stage progress, per-agent token / KV-cache / USD attribution, worktree paths, tickets, and the chronological Work-Progress Group Chat.
   - Call \`ai_team_agent_control\` to independently \`pause\`, \`resume\`, \`interrupt\`, \`wake\`, or \`update_loadout\` (hot-toggle MCP/Skills/Plugins) for any single agent.
   - Call \`ai_team_interject\` with \`target_agent\` to message one agent cleanly without polluting sibling contexts, or omit \`target_agent\` to guide the whole team.
   - Call \`ai_team_diff\` with \`revision_id="summary"\` to inspect the full pre-delivery net PR diff, or \`v2\` etc. for individual verified merges.
   - If the user spots any flaw while reviewing the diff, call \`ai_team_request_rework\` with \`feedback\` (and optional \`module_id\` / \`target_agent\`) to create a rework ticket, notify the group chat, and wake the module owner to fix and re-verify.
   - Call \`ai_team_control\` to pause, resume, or stop the entire run.
4. **Explicit Human-Approved Delivery to \`main\`**:
   - Verified work merges serially into \`team/integration\` only. **Only call \`ai_team_deliver\` when the user explicitly confirms merging into \`main\`.**

## Reporting Style

- Summarize progress as a concise, engineering-grade briefing (highlight architecture choices, review disagreements, scope blocks, and verification results; summarize routine plumbing briefly).
`;
fs.writeFileSync(
  path.join(PLUGIN_ROOT, "skills", "harness-team", "SKILL.md"),
  skillMd,
  "utf8",
);

console.log(`Built Claude Code plugin marketplace -> ${MARKET_ROOT}`);
