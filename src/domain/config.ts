/** Strict Zod configuration contracts: ExecutorSlot, ExternalMcp, RoleLoadout, TeamProfile. */

import { z } from "zod";
import { SecretRefSchema } from "./secrets.js";

const RESERVED_ROLE_IDS = new Set(["architect", "dev", "developer", "qa", "reviewer"]);
const RESERVED_MCP_IDS = new Set(["ai_team", "ai-team"]);

export const MockSlotSchema = z
  .object({
    kind: z.literal("mock").default("mock"),
    slot_id: z.string().min(1).default("default-mock"),
    scenario: z.string().min(1).default("full_lifecycle_demo"),
  })
  .strict();

export const HarnessCliSlotSchema = z
  .object({
    kind: z.literal("harness_cli"),
    slot_id: z.string().min(1),
    harness_type: z.enum(["deepseek_harness", "codex_cli", "claude_code", "acp_generic"]),
    command: z.string().min(1),
    model: z.string().min(1),
    provider: z.string().min(1).nullable().optional(),
    extra_args: z.array(z.string()).default([]),
    env_refs: z.record(z.string(), SecretRefSchema).default({}),
  })
  .strict();

export const OpenAICompatibleSlotSchema = z
  .object({
    kind: z.literal("openai_compatible"),
    slot_id: z.string().min(1),
    base_url: z.string().url(),
    model: z.string().min(1),
    api_key_ref: SecretRefSchema,
  })
  .strict();

export const ExecutorSlotSchema = z.discriminatedUnion("kind", [
  MockSlotSchema,
  HarnessCliSlotSchema,
  OpenAICompatibleSlotSchema,
]);

export type MockSlot = z.infer<typeof MockSlotSchema>;
export type HarnessCliSlot = z.infer<typeof HarnessCliSlotSchema>;
export type OpenAICompatibleSlot = z.infer<typeof OpenAICompatibleSlotSchema>;
export type ExecutorSlot = z.infer<typeof ExecutorSlotSchema>;

export const ExternalMcpServerSchema = z
  .object({
    server_id: z.string().regex(/^[a-z][a-z0-9_-]{1,47}$/),
    transport: z.enum(["stdio", "streamable_http"]).default("stdio"),
    command: z.string().min(1).nullable().optional(),
    args: z.array(z.string()).default([]),
    url: z.string().url().nullable().optional(),
    env_refs: z.record(z.string(), SecretRefSchema).default({}),
    header_refs: z.record(z.string(), SecretRefSchema).default({}),
    cwd: z.string().min(1).nullable().optional(),
    description: z.string().default(""),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (RESERVED_MCP_IDS.has(val.server_id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `MCP server_id ${val.server_id} is reserved for runtime bus.`,
      });
    }
    if (val.transport === "stdio" && !val.command?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `stdio MCP server ${val.server_id} requires \`command\`.`,
      });
    }
    if (val.transport === "streamable_http" && !val.url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `streamable_http MCP server ${val.server_id} requires \`url\`.`,
      });
    }
  });

export type ExternalMcpServerConfig = z.infer<typeof ExternalMcpServerSchema>;

export const RoleLoadoutSchema = z
  .object({
    mcp_servers: z.array(z.string()).max(12).default([]),
    skills: z.array(z.string()).max(12).default([]),
    enabled_plugins: z.array(z.string()).max(16).default([]),
    disabled_plugins: z.array(z.string()).max(16).default([]),
    required_tool_prefixes: z.array(z.string()).max(8).default([]),
    custom_instructions: z.string().max(2000).default(""),
  })
  .strict();

export type RoleLoadoutConfig = z.infer<typeof RoleLoadoutSchema>;

export const CustomRoleSchema = z
  .object({
    role_id: z.string().regex(/^[a-z][a-z0-9_-]{1,31}$/),
    title: z.string().min(1).max(64),
    responsibility: z.string().min(1).max(1000),
    stage: z.enum(["develop", "verify", "review"]).default("review"),
    count: z.number().int().min(1).max(3).default(1),
    slot_id: z.string().min(1).nullable().optional(),
    write_scope: z.array(z.string()).default([]),
    loadout: RoleLoadoutSchema.default({}),
  })
  .strict();

export type CustomRoleConfig = z.infer<typeof CustomRoleSchema>;

export const RoleAllocationSchema = z
  .object({
    architect: z.number().int().min(1).max(2).default(1),
    dev_per_module: z.number().int().min(1).max(3).default(1),
    qa: z.number().int().min(0).max(3).default(1),
    reviewer: z.number().int().min(0).max(3).default(1),
    bugfix_mode: z.enum(["module_owner", "leased_specialist"]).default("module_owner"),
    module_overrides: z.record(z.string(), z.number().int().min(1).max(3)).default({}),
  })
  .strict();

export const ReasoningEffortSchema = z.enum(["low", "medium", "high", "xhigh", "max"]);
export type ReasoningEffort = z.infer<typeof ReasoningEffortSchema>;

export const ModelBindingSchema = z
  .object({
    default_slot_id: z.string().min(1).default("default-mock"),
    role_overrides: z.record(z.string(), z.string()).default({}),
    agent_overrides: z.record(z.string(), z.string()).default({}),
    role_reasoning_effort: z.record(z.string(), ReasoningEffortSchema).default({}),
  })
  .strict();

export const EscalationPolicySchema = z
  .object({
    isolation_mode: z.enum(["write_guard", "strict_sparse"]).default("write_guard"),
    hide_tests_from_devs: z.boolean().default(true),
    max_debate_rounds: z.number().int().min(1).max(10).default(3),
    max_fix_retries: z.number().int().min(1).max(10).default(3),
    max_concurrent_agents: z.number().int().min(1).max(8).default(3),
    turn_timeout_seconds: z.number().int().min(30).max(1800).default(300),
    budget_limit_usd: z.number().gt(0).max(500).default(10.0),
    require_plan_approval: z.boolean().default(true),
    require_delivery_approval: z.boolean().default(true),
  })
  .strict();

export const TeamProfileSchema = z
  .object({
    schema_version: z.literal("1.0").default("1.0"),
    roles: RoleAllocationSchema.default({}),
    models: ModelBindingSchema.default({}),
    policy: EscalationPolicySchema.default({}),
    custom_roles: z.array(CustomRoleSchema).max(8).default([]),
    mcp_registry: z.array(ExternalMcpServerSchema).max(16).default([]),
    role_loadouts: z.record(z.string(), RoleLoadoutSchema).default({}),
  })
  .strict()
  .superRefine((val, ctx) => {
    const seenRoles = new Set<string>();
    for (const cr of val.custom_roles) {
      if (RESERVED_ROLE_IDS.has(cr.role_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Custom role_id ${cr.role_id} conflicts with built-in role.`,
        });
      }
      if (seenRoles.has(cr.role_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate custom role_id: ${cr.role_id}`,
        });
      }
      seenRoles.add(cr.role_id);
    }
    const seenMcps = new Set<string>();
    for (const srv of val.mcp_registry) {
      if (seenMcps.has(srv.server_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate MCP server_id: ${srv.server_id}`,
        });
      }
      seenMcps.add(srv.server_id);
    }
  });

export type TeamProfile = z.infer<typeof TeamProfileSchema>;

export const GlobalConfigFileSchema = z
  .object({
    $schema: z.string().optional(),
    schema_version: z.literal("1.0").default("1.0"),
    profile: TeamProfileSchema.default({}),
    slots: z.array(ExecutorSlotSchema).default([{ kind: "mock", slot_id: "default-mock", scenario: "full_lifecycle_demo" }]),
  })
  .strict();

export type GlobalConfigFile = z.infer<typeof GlobalConfigFileSchema>;

export function defaultTeamProfile(): TeamProfile {
  return TeamProfileSchema.parse({});
}

function mergeLoadouts(base: RoleLoadoutConfig, extra: RoleLoadoutConfig): RoleLoadoutConfig {
  const uniq = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])];
  const instructions = [base.custom_instructions.trim(), extra.custom_instructions.trim()]
    .filter(Boolean)
    .join("\n");
  return {
    mcp_servers: uniq(base.mcp_servers, extra.mcp_servers).slice(0, 12),
    skills: uniq(base.skills, extra.skills).slice(0, 12),
    enabled_plugins: uniq(base.enabled_plugins, extra.enabled_plugins).slice(0, 16),
    disabled_plugins: uniq(base.disabled_plugins, extra.disabled_plugins).slice(0, 16),
    required_tool_prefixes: uniq(base.required_tool_prefixes, extra.required_tool_prefixes).slice(0, 8),
    custom_instructions: instructions.slice(0, 2000),
  };
}

/** Resolve effective RoleLoadout (custom role -> agentId -> base role + module:<id> overlay). */
export function resolveLoadoutForAgent(
  profile: TeamProfile,
  agentId: string,
  role: string,
  moduleId?: string | null,
): { loadout: RoleLoadoutConfig; equippedMcps: ExternalMcpServerConfig[] } {
  let loadout: RoleLoadoutConfig | undefined;
  for (const cr of profile.custom_roles) {
    if (agentId.startsWith(`${cr.role_id}-`)) {
      loadout = cr.loadout;
      break;
    }
  }
  if (!loadout) {
    loadout = profile.role_loadouts[agentId];
  }
  if (!loadout) {
    const baseRole =
      profile.role_loadouts[role] ??
      (role === "developer" ? profile.role_loadouts["dev"] : undefined);
    const modOverlay = moduleId ? profile.role_loadouts[`module:${moduleId}`] : undefined;
    if (baseRole && modOverlay) {
      loadout = mergeLoadouts(baseRole, modOverlay);
    } else {
      loadout = modOverlay ?? baseRole;
    }
  }
  const effective = loadout ?? RoleLoadoutSchema.parse({});
  const byId = new Map(profile.mcp_registry.map((m) => [m.server_id, m]));
  const equippedMcps = effective.mcp_servers
    .map((id) => byId.get(id))
    .filter((m): m is ExternalMcpServerConfig => m !== undefined);
  return { loadout: effective, equippedMcps };
}
