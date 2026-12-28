/** Role/agent slot resolution and dynamic `<prefix>:<provider>/<model>` slot materialization. */

import { parseDynamicSlotId } from "../adapters/index.js";
import {
  HarnessCliSlotSchema,
  MockSlotSchema,
  type ExecutorSlot,
  type TeamProfile,
} from "../domain/index.js";

export function resolveSlotId(profile: TeamProfile, agentId: string, role: string): string {
  if (profile.models.agent_overrides[agentId]) return profile.models.agent_overrides[agentId]!;
  if (profile.models.role_overrides[role]) return profile.models.role_overrides[role]!;
  if (role === "developer" && profile.models.role_overrides.dev) {
    return profile.models.role_overrides.dev;
  }
  return profile.models.default_slot_id;
}

export function collectReferencedSlotIds(profile: TeamProfile): Set<string> {
  const sids = new Set<string>([
    profile.models.default_slot_id,
    ...Object.values(profile.models.role_overrides),
    ...Object.values(profile.models.agent_overrides),
  ]);
  for (const cr of profile.custom_roles) {
    if (cr.slot_id && cr.slot_id !== "inherit") sids.add(cr.slot_id);
  }
  return sids;
}

export function materializeDynamicSlots(
  existingSlots: readonly ExecutorSlot[],
  referencedSlotIds: ReadonlySet<string>,
): Map<string, ExecutorSlot> {
  const byId = new Map<string, ExecutorSlot>(existingSlots.map((s) => [s.slot_id, s]));
  type CliHarness = "deepseek_harness" | "codex_cli" | "claude_code";
  const findCliBase = (harnessType: CliHarness) =>
    existingSlots.find(
      (s): s is Extract<ExecutorSlot, { kind: "harness_cli" }> =>
        s.kind === "harness_cli" && s.harness_type === harnessType,
    );
  const dshBase = findCliBase("deepseek_harness");
  const codexBase = findCliBase("codex_cli");
  const claudeBase = findCliBase("claude_code");

  const makeCliSlot = (
    slotId: string,
    harnessType: CliHarness,
    model: string,
    provider?: string,
  ): ExecutorSlot => {
    const base =
      harnessType === "deepseek_harness"
        ? dshBase
        : harnessType === "claude_code"
          ? claudeBase
          : codexBase;
    const defaultCmd =
      harnessType === "deepseek_harness"
        ? "dsh"
        : harnessType === "claude_code"
          ? "claude"
          : "codex";
    return HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: slotId,
      harness_type: harnessType,
      command: base?.command ?? defaultCmd,
      ...(provider ? { provider } : {}),
      model,
      env_refs: base?.env_refs ?? {},
    });
  };

  for (const sid of referencedSlotIds) {
    if (byId.has(sid)) continue;
    if (sid === "deepseek-harness-local") {
      byId.set(sid, makeCliSlot(sid, "deepseek_harness", dshBase?.model ?? "deepseek-reasoner"));
      continue;
    }
    if (sid === "codex-cli-local") {
      byId.set(sid, makeCliSlot(sid, "codex_cli", codexBase?.model ?? "gpt-5.4"));
      continue;
    }
    if (sid === "claude-code-local") {
      byId.set(sid, makeCliSlot(sid, "claude_code", claudeBase?.model ?? "sonnet"));
      continue;
    }
    const parsed = parseDynamicSlotId(sid);
    if (!parsed) continue;
    if (
      parsed.platform === "deepseek_harness" ||
      parsed.platform === "codex_cli" ||
      parsed.platform === "claude_code"
    ) {
      byId.set(sid, makeCliSlot(sid, parsed.platform, parsed.modelId, parsed.providerId));
    } else if (parsed.platform === "openai_compatible") {
      const baseApi = byId.get(parsed.providerId);
      if (baseApi && baseApi.kind === "openai_compatible") {
        byId.set(sid, { ...baseApi, slot_id: sid, model: parsed.modelId });
      }
    }
  }
  if (!byId.has("default-mock")) byId.set("default-mock", MockSlotSchema.parse({}));
  return byId;
}
