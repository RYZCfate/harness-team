/** Layered JSON config store: `~/.ai_team/config.json` + `<repo>/.ai_team/profile.json`. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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

function deepMergeProfile(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, val] of Object.entries(override)) {
    if (key === "$schema") continue;
    if (
      val !== null &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      merged[key] !== null &&
      typeof merged[key] === "object" &&
      !Array.isArray(merged[key])
    ) {
      merged[key] = {
        ...(merged[key] as Record<string, unknown>),
        ...(val as Record<string, unknown>),
      };
    } else {
      merged[key] = val;
    }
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

  loadProfile(repoRoot?: string): TeamProfile {
    const globalProfile = this.loadGlobalConfig().profile;
    if (!repoRoot) return globalProfile;
    const projPath = this.profilePath(repoRoot);
    if (!fs.existsSync(projPath)) return globalProfile;
    const raw = JSON.parse(fs.readFileSync(projPath, "utf8")) as unknown;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new Error(`Expected JSON object in ${projPath}`);
    }
    const merged = deepMergeProfile(
      globalProfile as unknown as Record<string, unknown>,
      raw as Record<string, unknown>,
    );
    return TeamProfileSchema.parse(merged);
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
    const profile = this.loadProfile(repoRoot);
    const slots = this.loadGlobalConfig().slots;
    const snapshotJson = redactText(JSON.stringify({ profile, slots }));
    return { profile, slots, snapshotJson };
  }
}
