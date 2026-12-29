# Harness Team

**English** | [简体中文](./README.zh-CN.md)

**An isolated, disciplined multi-agent dev team for Claude Code, OpenAI Codex App, DeepSeek Harness, and any MCP client.**

> Real `git worktree` boundaries · Hidden tests (zero test-cheating) · Chronological Work-Progress Group Chat · Per-agent live control & isolated Skills/MCP · KV-cache & budget telemetry · PR-style file diff & 1-click rework before touching `main`.

[![License: MIT](https://img.shields.io/badge/License-MIT-18181b.svg)](./LICENSE)
[![Runtime: Node 22.13+ LTS](https://img.shields.io/badge/Node.js-%3E%3D22.13%20LTS-15803d.svg)](#requirements)
[![TypeScript](https://img.shields.io/badge/TypeScript-Single%20Process-2563eb.svg)](#architecture)
[![Zero Infra](https://img.shields.io/badge/Infra-Zero%20Docker%20%2F%20Redis-0f766e.svg)](#architecture)

---

## Try It in 10 Seconds ($0 API Cost, Zero Risk)

Want to see the workbench, Work-Progress Group Chat, per-agent control drawer, and PR file-by-file Diff + Rework loop **without spending a cent or touching your own Git repo**?

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
npm install && npm run build
node dist/cli/ai-team.js demo
```

This creates a temporary Git repository, runs a full multi-agent choreography (Architect → 2 parallel Worktree Developers → Code Review request-changes & fix → Hidden Tests → QA Sign-off → PR Diff), and opens the live workbench in your browser. You can even click **"打回返工修改" (Request Rework)** or **`@agent`** live in the UI to test the full loop interactively.

---

## Why Harness Team?

If you already code with AI daily, you have probably hit these walls:
- **Context rot**: one long chat turns into spaghetti edits across unrelated files.
- **Parallel agents stepping on each other**: two subagents edit the same files and break the repo.
- **Reward hacking**: an agent quietly modifies your `tests/` just to make CI green.
- **Black-box execution & runaway token burn**: you can't tell who handed off what, can't steer one agent cleanly, and API costs spike from cache misses.

**Harness Team fixes these at the engineering-runtime layer**, while keeping architecture approval, PR diff review, and `main` branch delivery strictly in your hands:

| Capability | How Harness Team Does It |
| :--- | :--- |
| **Hard Git Isolation** | Every module developer runs in its own `git worktree` with pre-write interception (Codex native approval hooks) + post-turn `ScopeGuard` physical `git diff` rollback. |
| **Anti-Cheating Verification** | `tests/` is hidden during coding (`write_guard` / `strict_sparse`). Before merge, a hidden full-repo Shadow Sandbox runs your real test suite (`pnpm test`, `pytest`, `go test`, `cargo test`, etc.) + independent QA sign-off. |
| **Work-Progress Group Chat** | See every handoff, review comment, bug report, and back-and-forth discussion in chronological order—without polluting sibling agents' contexts. |
| **Per-Agent Free Control** | Click any agent in the sticky rail to inspect its live trail, per-agent token/KV-cache/USD attribution, copy its worktree path, pause/resume/interrupt (`turn/interrupt`), `@mention` directly, or hot-toggle its own Plugins / MCP / Skills. |
| **PR Diff & 1-Click Rework** | All verified changes merge serially (`--no-ff`) into `team/integration` only. Inspect the net PR diff file-by-file with GitHub-style diffstat bars; spot an issue → send rework feedback to the module owner and re-verify; `main` is never touched until you click **Deliver**. |
| **KV-Cache & Cost Control** | Static-first system prompts, deduplicated turn context, stable session tokens, native thread handle reuse, observation masking, and hard per-run USD budget guardrails. |

---

## Quick Install

### Requirements
- **Node.js `>= 22.13.0` (Active LTS) or `24+`** (uses built-in `node:sqlite` — zero native compilation or external DB)
- **Git `>= 2.38`**
- **Claude Code**, **OpenAI Codex App**, **DeepSeek Harness Desktop**, or any **MCP / OpenAI-compatible** client

### Option 1: Claude Code Official Plugin (Marketplace & PreToolUse Hooks)

**Direct from GitHub Marketplace (inside Claude Code or terminal):**

```bash
claude plugin marketplace add RYZCfate/harness-team
claude plugin install harness-team@harness-team
```

- Uses Claude Code's official plugin manifest (`.claude-plugin/marketplace.json` + `.claude-plugin/plugin.json`), `${CLAUDE_PLUGIN_ROOT}` `.mcp.json`, native `/harness-team` Skill, headless `stream-json` + `--resume` (Anthropic prompt-cache friendly), `--effort`, `--strict-mcp-config`, and **official `PreToolUse` ScopeGuard hooks** (`permissionDecision: "deny"`) that block out-of-scope writes and forbidden Git commands before disk execution.
- **From source** (works with `npm` or `pnpm`):
```bash
npm install && npm run build && npm run build:claude-plugin
node dist/cli/ai-team.js install-claude
```

### Option 2: OpenAI Codex App Plugin

> Close Codex / ChatGPT Desktop before installing or upgrading so plugin cache files are not locked.

**Direct from GitHub Marketplace (no clone required):**

```bash
codex plugin marketplace add RYZCfate/harness-team
codex plugin add harness-team@harness-team
```

Or inside Codex App: **Settings → Plugins → Add Marketplace → `RYZCfate/harness-team`**, then install **AI Team 协作室 (Harness Team)**.
Tip: enable `enable_mcp_apps = true` under `[features]` in `~/.codex/config.toml` for the embedded MCP App workbench (falls back seamlessly to `http://127.0.0.1:47892` local console).

**From source:**

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
npm install && npm run build && npm run build:codex-plugin
node dist/cli/ai-team.js install-codex --enable-mcp-apps
```

### Option 3: DeepSeek Harness Desktop Plugin

**From Plugin Store / npm:**

```bash
dsh plugin --profile desktop add dsh-plugin-ai-team
```

**From source:**

```bash
pnpm run build && pnpm run build:dsh-plugin
node dist/cli/ai-team.js install-dsh
```

### Option 4: Universal `stdio` MCP Server & CLI

Works with any MCP-compatible coding host:

```json
{
  "mcpServers": {
    "harness-team": {
      "command": "node",
      "args": ["/absolute/path/to/harness-team/dist/cli/stdio-mcp.js"]
    }
  }
}
```

Useful CLI commands:

```bash
node dist/cli/ai-team.js demo                   # $0 interactive demo in a temp Git repo
node dist/cli/ai-team.js console --port 47892   # Standalone visual workbench & config UI
node dist/cli/ai-team.js doctor                 # Check Node 22.13+, node:sqlite, Git & host CLIs
node dist/cli/ai-team.js config show --repo .   # Inspect effective layered JSON config
```

---

## Exposed MCP Tools

| Tool | Purpose |
| :--- | :--- |
| `ai_team_open_room` | Open the visual Team Config & Live Collaboration Workbench |
| `ai_team_list_models` | Discover runnable models from Codex, DeepSeek Harness, and custom API slots |
| `ai_team_inventory` | Discover host-installed Plugins, MCP servers, and Skills |
| `ai_team_get_config` / `ai_team_configure` | Inspect or update roles, module overrides, reasoning effort, loadouts, and guardrails (strictly rejects plaintext API keys — `env:VAR_NAME` only) |
| `ai_team_start` | Launch an isolated multi-agent run in a Git repo (foreground live briefings + human checkpoints) |
| `ai_team_status` | Read structured progress, per-agent usage/worktree status, group chat, and open decisions |
| `ai_team_decide` | Approve/reject architecture plans (supports inline `module_overrides` & `verification_command`) |
| `ai_team_interject` | Send live guidance to the whole team or directly to one `target_agent` (clean sibling contexts) |
| `ai_team_agent_control` | Independently `pause` / `resume` / `interrupt` / `wake` / `update_loadout` for any single agent |
| `ai_team_diff` | Inspect full pre-delivery net PR diff (`revision_id="summary"`) or any verified revision (`v2...`) |
| `ai_team_request_rework` | Send PR review feedback back to a module owner to fix, re-verify, and re-merge |
| `ai_team_control` | Pause, resume, or stop the run |
| `ai_team_deliver` | Explicitly merge verified `team/integration` into your target branch (`main`) |

---

## Architecture

Single-process TypeScript on **Node.js 22.13+ LTS / 24+** (`node:sqlite` WAL + `BEGIN IMMEDIATE` — zero Docker, Redis, or external DB):

```text
src/
  domain/       # Zero-dependency Zod schemas, path guards, pricing, secret redaction
  storage/      # Node 22.13+ built-in node:sqlite (WAL + transactional event log + runtime lock)
  git-plane/    # Sole Git write boundary: Worktrees, ScopeGuard, MergeGate CAS, 6-step CrashRecovery
  verifier/     # Hidden full-repo Shadow Verification sandbox + bug freshness gate
  bus/          # Pure state machine, deadlock/debate/budget guards, QA sign-off gate
  adapters/     # Claude Code CLI / Codex App Server / Codex CLI / DeepSeek Harness / OpenAI-compatible / Mock
  claude-plugin/# Official Claude Code MCP server entrypoint (auto-binds Claude Code default model)
  mcp/          # 13 internal collaboration tools + 127.0.0.1 Streamable HTTP server
  scheduler/    # Zero-cost wakeup scheduler, static-first prompts, reasoning effort & loadout routing
  runtime/      # Layered config store, host inventory discovery, single-process orchestrator
  codex-plugin/ # Codex App MCP server, SSE local console, narrator, elicitation, zero-build UI
  dsh-host/     # DeepSeek Harness Cordis host plugin + local SSE server
  dsh-client/   # DeepSeek Harness native Settings + Live Collaboration Room sidebar
  cli/          # Unified CLI (`demo` / `console` / `doctor` / `config` / `install-*`) & stdio MCP
tests/          # 24 suites / 86+ unit & real-Git integration tests ($0 offline)
```

## Development & Tests

```bash
pnpm run typecheck
pnpm run build
pnpm run build:dsh-plugin
pnpm run build:codex-plugin
pnpm run pack:codex-zip
pnpm test
```

All tests run 100% offline against real temporary Git repositories with zero API keys required.

## License & Policies

- [MIT License](./LICENSE) · [Privacy Policy](./PRIVACY.md) · [Terms of Service](./TERMS.md)
