/** In-process translator syncing DSH volatile plugin config directly to LayeredConfigStore. */

import type { LayeredConfigStore } from "../runtime/index.js";

function readVolatile(val: unknown): unknown {
  if (val && typeof val === "object" && "get" in val && typeof (val as { get: unknown }).get === "function") {
    return (val as { get: () => unknown }).get();
  }
  return val;
}

function splitCsv(raw: unknown): string[] {
  return String(raw ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeLoadout(src: unknown): Record<string, unknown> {
  if (!src || typeof src !== "object") return {};
  const rec = src as Record<string, unknown>;
  return {
    mcp_servers: splitCsv(rec.mcpServers),
    skills: splitCsv(rec.skills),
    enabled_plugins: splitCsv(rec.enabledPlugins),
    disabled_plugins: splitCsv(rec.disabledPlugins),
    required_tool_prefixes: splitCsv(rec.requiredTools),
    custom_instructions: String(rec.customInstructions ?? "").trim(),
  };
}

/** Convert DSH volatile config fields into a validated global `~/.ai_team/config.json` patch. */
export function buildProfilePatchFromDshConfig(
  config: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};

  const roles: Record<string, unknown> = {};
  const architectCount = readVolatile(config.architectCount);
  const devPerModule = readVolatile(config.devPerModule);
  const qaCount = readVolatile(config.qaCount);
  const reviewerCount = readVolatile(config.reviewerCount);
  const bugfixMode = readVolatile(config.bugfixMode);
  if (typeof architectCount === "number") roles.architect = architectCount;
  if (typeof devPerModule === "number") roles.dev_per_module = devPerModule;
  if (typeof qaCount === "number") roles.qa = qaCount;
  if (typeof reviewerCount === "number") roles.reviewer = reviewerCount;
  if (bugfixMode === "module_owner" || bugfixMode === "leased_specialist") {
    roles.bugfix_mode = bugfixMode;
  }
  if (Object.keys(roles).length > 0) patch.roles = roles;

  const models: Record<string, unknown> = {};
  const defaultSlotId = readVolatile(config.defaultSlotId);
  if (typeof defaultSlotId === "string" && defaultSlotId.trim()) {
    models.default_slot_id = defaultSlotId.trim();
  }
  const roleOverrides: Record<string, string> = {};
  const roleSlotMap: readonly (readonly [string, unknown])[] = [
    ["architect", readVolatile(config.architectSlotId)],
    ["dev", readVolatile(config.devSlotId)],
    ["qa", readVolatile(config.qaSlotId)],
    ["reviewer", readVolatile(config.reviewerSlotId)],
  ];
  let hasSlotKey = false;
  for (const [roleKey, rawVal] of roleSlotMap) {
    if (typeof rawVal === "string") {
      hasSlotKey = true;
      const trimmed = rawVal.trim();
      if (trimmed && trimmed !== "inherit") {
        roleOverrides[roleKey] = trimmed;
      }
    }
  }
  if (hasSlotKey) models.role_overrides = roleOverrides;
  if (Object.keys(models).length > 0) patch.models = models;

  const policy: Record<string, unknown> = {};
  const isolationMode = readVolatile(config.isolationMode);
  const hideTestsFromDevs = readVolatile(config.hideTestsFromDevs);
  const maxConcurrentAgents = readVolatile(config.maxConcurrentAgents);
  const maxDebateRounds = readVolatile(config.maxDebateRounds);
  const maxFixRetries = readVolatile(config.maxFixRetries);
  const budgetLimitUsd = readVolatile(config.budgetLimitUsd);
  const requirePlanApproval = readVolatile(config.requirePlanApproval);
  const requireDeliveryApproval = readVolatile(config.requireDeliveryApproval);

  if (isolationMode === "write_guard" || isolationMode === "strict_sparse") {
    policy.isolation_mode = isolationMode;
  }
  if (typeof hideTestsFromDevs === "boolean") policy.hide_tests_from_devs = hideTestsFromDevs;
  if (typeof maxConcurrentAgents === "number") policy.max_concurrent_agents = maxConcurrentAgents;
  if (typeof maxDebateRounds === "number") policy.max_debate_rounds = maxDebateRounds;
  if (typeof maxFixRetries === "number") policy.max_fix_retries = maxFixRetries;
  if (typeof budgetLimitUsd === "number") policy.budget_limit_usd = budgetLimitUsd;
  if (typeof requirePlanApproval === "boolean") policy.require_plan_approval = requirePlanApproval;
  if (typeof requireDeliveryApproval === "boolean") {
    policy.require_delivery_approval = requireDeliveryApproval;
  }
  if (Object.keys(policy).length > 0) patch.policy = policy;

  const rawCustomRoles = readVolatile(config.customRoles);
  if (Array.isArray(rawCustomRoles)) {
    const normalizedRoles: Record<string, unknown>[] = [];
    for (const item of rawCustomRoles) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const roleId = String(rec.roleId ?? "").trim().toLowerCase();
      const title = String(rec.title ?? "").trim();
      const responsibility = String(rec.responsibility ?? "").trim();
      if (!roleId || !title || !responsibility) continue;
      const slotRaw = String(rec.slotId ?? "inherit").trim();
      normalizedRoles.push({
        role_id: roleId,
        title,
        responsibility,
        stage: ["develop", "verify", "review"].includes(String(rec.stage)) ? rec.stage : "review",
        count: Math.max(1, Math.min(3, Number(rec.count) || 1)),
        slot_id: slotRaw && slotRaw !== "inherit" ? slotRaw : null,
        write_scope: splitCsv(rec.writeScope),
        loadout: normalizeLoadout(rec),
      });
    }
    patch.custom_roles = normalizedRoles;
  }

  const rawMcpReg = readVolatile(config.mcpRegistry);
  if (Array.isArray(rawMcpReg)) {
    const normalizedMcps: Record<string, unknown>[] = [];
    for (const item of rawMcpReg) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const serverId = String(rec.serverId ?? "").trim().toLowerCase();
      if (!serverId) continue;
      const transport = rec.transport === "streamable_http" ? "streamable_http" : "stdio";
      const envRefs: Record<string, string> = {};
      for (const pair of splitCsv(rec.envRefs)) {
        const eq = pair.indexOf("=");
        if (eq > 0) {
          const k = pair.slice(0, eq).trim();
          const v = pair.slice(eq + 1).trim();
          if (k && v) envRefs[k] = v;
        }
      }
      if (transport === "stdio") {
        const cmd = String(rec.command ?? "").trim();
        if (!cmd) continue;
        normalizedMcps.push({
          server_id: serverId,
          transport: "stdio",
          command: cmd,
          args: splitCsv(rec.args),
          env_refs: envRefs,
          description: String(rec.description ?? "").trim(),
        });
      } else {
        const url = String(rec.url ?? "").trim();
        if (!url) continue;
        normalizedMcps.push({
          server_id: serverId,
          transport: "streamable_http",
          url,
          header_refs: envRefs,
          description: String(rec.description ?? "").trim(),
        });
      }
    }
    patch.mcp_registry = normalizedMcps;
  }

  const rawLoadouts = readVolatile(config.roleLoadouts);
  if (rawLoadouts && typeof rawLoadouts === "object" && !Array.isArray(rawLoadouts)) {
    const mapOut: Record<string, unknown> = {};
    for (const [roleKey, val] of Object.entries(rawLoadouts as Record<string, unknown>)) {
      if (!roleKey || !val || typeof val !== "object") continue;
      mapOut[roleKey] = normalizeLoadout(val);
    }
    patch.role_loadouts = mapOut;
  }

  const rawApiSlots = readVolatile(config.customApiSlots);
  if (Array.isArray(rawApiSlots)) {
    const apis: Record<string, unknown>[] = [];
    for (const item of rawApiSlots) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const slotId = String(rec.slotId ?? "").trim();
      const baseUrl = String(rec.baseUrl ?? "").trim();
      const model = String(rec.model ?? "").trim();
      const apiKeyRef = String(rec.apiKeyRef ?? "").trim();
      if (!slotId || !baseUrl || !model || !apiKeyRef) continue;
      apis.push({ slot_id: slotId, base_url: baseUrl, model, api_key_ref: apiKeyRef });
    }
    patch.custom_api_slots = apis;
  }

  return patch;
}

export function syncDshConfigToStore(
  configStore: LayeredConfigStore,
  config: Readonly<Record<string, unknown>>,
): void {
  const patch = buildProfilePatchFromDshConfig(config);
  if (Object.keys(patch).length === 0) return;
  configStore.applyPatch(patch, { scope: "global" });
}
