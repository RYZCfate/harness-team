/** Layered JSON config store: `~/.ai_team/config.json` + `<repo>/.ai_team/profile.json`. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { discoverPreferredHostSlot } from "../adapters/index.js";
import {
  ExecutorSlotSchema,
  GlobalConfigFileSchema,
  MockSlotSchema,
  TeamProfileSchema,
  redactText,
  type ExecutorSlot,
  type GlobalConfigFile,
  type TeamProfile,
} from "../domain/index.js";
import { RUNTIME_DIR_NAME } from "../git-plane/index.js";

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function deepMergeProfile(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, val] of Object.entries(override)) {
    if (key === "$schema") continue;
    merged[key] =
      isPlainObject(val) && isPlainObject(merged[key])
        ? deepMergeProfile(merged[key], val)
        : val;
  }
  return merged;
}

export class LayeredConfigStore {
  readonly userConfigDir: string;

  constructor(userConfigDir?: string) {
    this.userConfigDir = userConfigDir
      ? path.resolve(userConfigDir)
      : path.resolve(os.homedir(), RUNTIME_DIR_NAME);
  }

  get globalConfigPath(): string {
    return path.join(this.userConfigDir, "config.json");
  }

  profilePath(repoRoot: string): string {
    return path.join(path.resolve(repoRoot), RUNTIME_DIR_NAME, "profile.json");
  }

  private ensureMockSlot(slots: readonly ExecutorSlot[]): ExecutorSlot[] {
    const validated = slots.map((s) => ExecutorSlotSchema.parse(s));
    if (!validated.some((s) => s.slot_id === "default-mock")) {
      return [MockSlotSchema.parse({}), ...validated];
    }
    return validated;
  }

  loadGlobalConfig(): GlobalConfigFile {
    if (fs.existsSync(this.globalConfigPath)) {
      const raw = JSON.parse(fs.readFileSync(this.globalConfigPath, "utf8")) as unknown;
      const parsed = GlobalConfigFileSchema.parse(raw);
      return { ...parsed, slots: this.ensureMockSlot(parsed.slots) };
    }
    return GlobalConfigFileSchema.parse({});
  }

  /**
   * On first launch (when no global config file has been saved yet), automatically bind
   * `default_slot_id` to the host's signed-in runnable model so users never run Mock by surprise.
   */
  ensureHostDefaultModel(
    preferredPlatform: "codex_cli" | "deepseek_harness" | "claude_code",
    options?: { readonly homeDir?: string; readonly sourceEnv?: NodeJS.ProcessEnv },
  ): string | null {
    if (fs.existsSync(this.globalConfigPath)) return null;
    const picked = discoverPreferredHostSlot(preferredPlatform, options);
    if (!picked) return null;
    this.applyPatch({ models: { default_slot_id: picked.slot_id } }, { scope: "global" });
    return picked.slot_id;
  }

  saveGlobalConfig(cfg: GlobalConfigFile): GlobalConfigFile {
    const validated = GlobalConfigFileSchema.parse(cfg);
    const normalized: GlobalConfigFile = {
      ...validated,
      slots: this.ensureMockSlot(validated.slots),
    };
    fs.mkdirSync(this.userConfigDir, { recursive: true });
    fs.writeFileSync(this.globalConfigPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
    return normalized;
  }

  private mergeProjectProfile(globalProfile: TeamProfile, repoRoot?: string): TeamProfile {
    if (!repoRoot) return globalProfile;
    const projPath = this.profilePath(repoRoot);
    if (!fs.existsSync(projPath)) return globalProfile;
    const raw = JSON.parse(fs.readFileSync(projPath, "utf8")) as unknown;
    if (!isPlainObject(raw)) throw new Error(`Expected JSON object in ${projPath}`);
    return TeamProfileSchema.parse(
      deepMergeProfile(globalProfile as unknown as Record<string, unknown>, raw),
    );
  }

  loadProfile(repoRoot?: string): TeamProfile {
    return this.mergeProjectProfile(this.loadGlobalConfig().profile, repoRoot);
  }

  saveProfile(repoRoot: string, profile: TeamProfile): TeamProfile {
    const validated = TeamProfileSchema.parse(profile);
    const projPath = this.profilePath(repoRoot);
    fs.mkdirSync(path.dirname(projPath), { recursive: true });
    fs.writeFileSync(projPath, `${JSON.stringify(validated, null, 2)}\n`, "utf8");
    return validated;
  }

  /** Apply a partial profile + optional custom OpenAI-compatible API slots patch to global or project config. */
  applyPatch(
    patch: Record<string, unknown>,
    options?: { scope?: "global" | "project"; repoRoot?: string },
  ): GlobalConfigFile {
    const current = this.loadGlobalConfig();
    const { custom_api_slots: rawApiSlots, ...profilePatch } = patch;

    let nextSlots = [...current.slots];
    if (Array.isArray(rawApiSlots)) {
      // Replace existing openai_compatible slots while preserving mock & harness_cli slots.
      nextSlots = nextSlots.filter((s) => s.kind !== "openai_compatible");
      for (const item of rawApiSlots) {
        if (typeof item !== "object" || item === null) continue;
        const rec = item as Record<string, unknown>;
        nextSlots.push(
          ExecutorSlotSchema.parse({
            kind: "openai_compatible",
            slot_id: rec.slot_id,
            base_url: rec.base_url,
            model: rec.model,
            api_key_ref: rec.api_key_ref,
          }),
        );
      }
    }

    const scope = options?.scope ?? "global";
    if (scope === "project" && options?.repoRoot) {
      const mergedProfile = TeamProfileSchema.parse(
        deepMergeProfile(
          this.loadProfile(options.repoRoot) as unknown as Record<string, unknown>,
          profilePatch,
        ),
      );
      this.saveProfile(options.repoRoot, mergedProfile);
      return this.saveGlobalConfig({ ...current, slots: nextSlots });
    }

    const mergedGlobal = TeamProfileSchema.parse(
      deepMergeProfile(current.profile as unknown as Record<string, unknown>, profilePatch),
    );
    return this.saveGlobalConfig({ ...current, profile: mergedGlobal, slots: nextSlots });
  }

  buildFrozenSnapshot(repoRoot: string): {
    profile: TeamProfile;
    slots: ExecutorSlot[];
    snapshotJson: string;
  } {
    const globalCfg = this.loadGlobalConfig();
    const profile = this.mergeProjectProfile(globalCfg.profile, repoRoot);
    const snapshotJson = redactText(JSON.stringify({ profile, slots: globalCfg.slots }));
    return { profile, slots: globalCfg.slots, snapshotJson };
  }
}
