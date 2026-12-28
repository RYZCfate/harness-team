---
name: harness-team
description: Orchestrate an isolated multi-agent engineering team in Claude Code (Architect, parallel module Developers in Git Worktrees with PreToolUse ScopeGuard hooks, hidden Shadow Verification, independent QA, Reviewer, live Work-Progress Group Chat, and human-approved main delivery).
---

# Harness Team — Isolated Multi-Agent Engineering Team for Claude Code

Use this skill whenever the user wants multi-agent parallel coding, Git Worktree module isolation, hidden anti-cheating test verification, independent QA sign-off, per-agent control, or wants to open/configure the visual AI Team Workbench.

## Core Workflow

1. **Open Visual Workbench & Configure Team**:
   - Call `ai_team_open_room` whenever the user wants to configure agent counts, per-module developer counts, Claude Code / Codex / DeepSeek models, `--effort` reasoning levels, or per-agent Plugins / MCP / Skills.
   - Share the clickable local workbench URLs (`settings_url` and `room_url`, e.g. `http://127.0.0.1:47892/?tab=room`) in your reply.
   - You can also inspect or modify settings directly via `ai_team_list_models`, `ai_team_inventory`, `ai_team_get_config`, and `ai_team_configure` (never write plaintext API keys — only `env:VAR_NAME`).
2. **Start Isolated Multi-Agent Execution**:
   - Call `ai_team_start` with the target Git repo path and user goal (default `background: false` streams narrated progress and pauses cleanly at human checkpoints).
   - When `openDecisions` contains `plan_approval`, **never approve on the user's behalf**: clearly present the proposed module boundaries, `depends_on` graph, and verification command, then call `ai_team_decide` (optionally passing `module_overrides` and `verification_command`) after the user decides.
3. **Free Per-Agent Control, Work-Progress Group Chat & PR Diff Rework**:
   - Call `ai_team_status` to show real-time stage progress, per-agent token / KV-cache / USD attribution, worktree paths, tickets, and the chronological Work-Progress Group Chat.
   - Call `ai_team_agent_control` to independently `pause`, `resume`, `interrupt`, `wake`, or `update_loadout` (hot-toggle MCP/Skills/Plugins) for any single agent.
   - Call `ai_team_interject` with `target_agent` to message one agent cleanly without polluting sibling contexts, or omit `target_agent` to guide the whole team.
   - Call `ai_team_diff` with `revision_id="summary"` to inspect the full pre-delivery net PR diff, or `v2` etc. for individual verified merges.
   - If the user spots any flaw while reviewing the diff, call `ai_team_request_rework` with `feedback` (and optional `module_id` / `target_agent`) to create a rework ticket, notify the group chat, and wake the module owner to fix and re-verify.
   - Call `ai_team_control` to pause, resume, or stop the entire run.
4. **Explicit Human-Approved Delivery to `main`**:
   - Verified work merges serially into `team/integration` only. **Only call `ai_team_deliver` when the user explicitly confirms merging into `main`.**

## Reporting Style

- Summarize progress as a concise, engineering-grade briefing (highlight architecture choices, review disagreements, scope blocks, and verification results; summarize routine plumbing briefly).
