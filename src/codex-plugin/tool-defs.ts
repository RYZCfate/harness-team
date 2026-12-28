/** Native Codex App Plugin MCP tool definitions with OpenAI MCP Extensions UI metadata. */

export const CODEX_UI_RESOURCE_URI = "ui://harness-team/room.html";
export const CODEX_UI_MIME_TYPE = "text/html;profile=mcp-app";

export interface CodexMcpToolDef {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly _meta?: Readonly<Record<string, unknown>>;
}

const ROOM_UI_META = {
  ui: {
    resourceUri: CODEX_UI_RESOURCE_URI,
    visibility: ["model", "app"],
  },
} as const;

const ROOM_ENTRYPOINT_META = {
  ui: {
    resourceUri: CODEX_UI_RESOURCE_URI,
    visibility: ["model", "app"],
  },
  "openai/ui": {
    entrypoints: [{ type: "global" }, { type: "thread" }],
  },
} as const;

export const CODEX_PLUGIN_TOOLS: readonly CodexMcpToolDef[] = [
  {
    name: "ai_team_open_room",
    description:
      "Open the AI Team Live Collaboration Room & Role/Model Settings panel (Sidebar & Conversation Panel) and return the latest run snapshot.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string", description: "Optional run ID to inspect." },
        repo_root: { type: "string", description: "Optional Git repository root path." },
      },
    },
    _meta: ROOM_ENTRYPOINT_META,
  },
  {
    name: "ai_team_start",
    description:
      "Start an isolated multi-agent engineering run in a Git repository with Worktree isolation, ScopeGuard rollback, hidden Shadow Verification, auto QA, and serialized merge gating.",
    inputSchema: {
      type: "object",
      required: ["goal"],
      properties: {
        goal: { type: "string", description: "Clear engineering goal for the AI team." },
        repo_root: { type: "string", description: "Absolute path to target Git repository." },
        verification_command: {
          type: "string",
          description: "Optional project test/build command for hidden Shadow Verification.",
        },
        background: {
          type: "boolean",
          description:
            "Default false (foreground live streaming with progress updates and native elicitation prompts at human checkpoints). Set true only if user explicitly asks for silent background mode.",
        },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_status",
    description:
      "Inspect live AI Team run state: active agents, tickets, white-box discussion threads, revisions, and pending human decisions.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_decide",
    description:
      "Submit human ruling on an open decision card (e.g. approve_plan, reject_plan with guidance, or deadlock/debate resolution).",
    inputSchema: {
      type: "object",
      required: ["decision_id", "option"],
      properties: {
        run_id: { type: "string" },
        decision_id: { type: "string" },
        option: { type: "string" },
        guidance: { type: "string" },
        module_overrides: {
          type: "object",
          description: "Optional per-module developer counts to apply when approving plan (e.g. {\"auth\": 2}).",
        },
        verification_command: {
          type: "string",
          description: "Optional verification command to set/override when approving plan.",
        },
        background: { type: "boolean" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_interject",
    description:
      "Send human guidance to the whole team, a specific discussion thread, or a single agent (`target_agent` steers only that agent without polluting sibling agents' contexts).",
    inputSchema: {
      type: "object",
      required: ["content"],
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string", description: "Optional thread ID." },
        target_agent: {
          type: "string",
          description: "Optional specific agentId (e.g. dev-auth-1) for private directed guidance + turn/steer.",
        },
        content: { type: "string" },
      },
    },
  },
  {
    name: "ai_team_agent_control",
    description:
      "Independently control a single agent (pause, resume, interrupt active turn via native turn/interrupt, wake, or hot-update its independent Skills/MCP/Plugins loadout).",
    inputSchema: {
      type: "object",
      required: ["agent_id", "action"],
      properties: {
        run_id: { type: "string" },
        agent_id: { type: "string", description: "Target agent ID (e.g. dev-auth-1, qa-1, reviewer-1)." },
        action: {
          type: "string",
          enum: ["pause", "resume", "interrupt", "wake", "update_loadout"],
        },
        loadout: {
          type: "object",
          description: "For action='update_loadout': independent mcp_servers, skills, enabled_plugins, custom_instructions for this agent.",
        },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_diff",
    description:
      "Inspect Git Diff for a merged revision (e.g. v2) or pass revision_id='summary' for the PR-style net diff from main to team/integration.",
    inputSchema: {
      type: "object",
      required: ["revision_id"],
      properties: {
        run_id: { type: "string" },
        revision_id: { type: "string" },
      },
    },
  },
  {
    name: "ai_team_control",
    description: "Pause, resume, or stop an active AI Team orchestration run.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        run_id: { type: "string" },
        action: { type: "string", enum: ["pause", "resume", "stop"] },
      },
    },
  },
  {
    name: "ai_team_deliver",
    description: "Explicitly merge verified team/integration branch into the repository target main branch.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_request_rework",
    description:
      "Send pre-delivery PR review feedback back to a module/agent, reopen the run, create a rework ticket, and wake the owner to fix and re-verify.",
    inputSchema: {
      type: "object",
      required: ["feedback"],
      properties: {
        run_id: { type: "string" },
        feedback: { type: "string", description: "Specific PR review comments or requested changes." },
        module_id: { type: "string", description: "Optional target module ID." },
        target_agent: { type: "string", description: "Optional target agent ID." },
        background: { type: "boolean" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_list_models",
    description:
      "Discover runnable models across Codex (~/.codex/models_cache.json), DeepSeek Harness, configured slots, and OpenAI-compatible APIs.",
    inputSchema: {
      type: "object",
      properties: {
        probe_http: { type: "boolean" },
      },
    },
  },
  {
    name: "ai_team_get_config",
    description: "Inspect global (~/.ai_team/config.json) and project (.ai_team/profile.json) AI Team configuration.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_configure",
    description:
      "Update AI Team configuration (roles, models, policy, isolation_mode, custom_roles, role_loadouts). Rejects plaintext secrets.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" },
        scope: { type: "string", enum: ["global", "project"] },
        roles: { type: "object" },
        models: { type: "object" },
        policy: { type: "object" },
        custom_roles: { type: "array" },
        custom_api_slots: { type: "array" },
        mcp_registry: { type: "array" },
        role_loadouts: { type: "object" },
      },
    },
    _meta: ROOM_UI_META,
  },
  {
    name: "ai_team_inventory",
    description: "Discover host-installed Skills and MCP servers from Codex, ~/.agents, Claude, and DeepSeek Harness.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" },
      },
    },
  },
];
