/** Cross-platform ModelCatalog discovery (configured slots, DSH, Claude, Codex, OpenAI /v1/models). */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  discoverClaudeExecutable,
  isLoopbackUrl,
  resolveSecretEnvRef,
  type ExecutorSlot,
} from "../domain/index.js";
import { formatDynamicSlotId } from "./shared.js";

export { formatDynamicSlotId };

export interface ModelCatalogEntry {
  readonly platform: string;
  readonly provider_id: string;
  readonly provider_name: string;
  readonly model_id: string;
  readonly model_name: string;
  readonly slot_id: string;
  readonly source: "builtin" | "configured_slot" | "cli_config" | "http_models_api";
  readonly runnable: boolean;
}

export interface ModelCatalogSnapshot {
  readonly entries: readonly ModelCatalogEntry[];
  readonly warnings: readonly string[];
}

function scanDshDefaultModel(homeDir: string): ModelCatalogEntry[] {
  const patch = path.join(homeDir, ".dsh", "profiles", "desktop", "cordis.patch.yml");
  if (!fs.existsSync(patch)) return [];
  try {
    const text = fs.readFileSync(patch, "utf8");
    const blockMatch = /id:\s*agent-default-model\b[\s\S]*?(?=\r?\n-\s+id:|$)/.exec(text);
    const segment = blockMatch ? blockMatch[0] : text;
    const provMatch = /provider:\s*([^\s#]+)/.exec(segment);
    const modelMatch = /model:\s*([^\s#]+)/.exec(segment);
    if (!modelMatch?.[1]) return [];
    const prov = (provMatch?.[1] ?? "deepseek-account").replace(/^['"]|['"]$/g, "");
    const model = modelMatch[1].replace(/^['"]|['"]$/g, "");
    return [
      {
        platform: "deepseek_harness",
        provider_id: prov,
        provider_name: `DeepSeek Harness (${prov})`,
        model_id: model,
        model_name: `${model} (宿主当前默认)`,
        slot_id: formatDynamicSlotId("deepseek_harness", prov, model),
        source: "cli_config",
        runnable: true,
      },
    ];
  } catch {
    return [];
  }
}

function scanClaudeSettings(
  homeDir: string,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): ModelCatalogEntry[] {
  const settingsPath = path.join(homeDir, ".claude", "settings.json");
  const claudeJsonPath = path.join(homeDir, ".claude.json");
  const hasSettings = fs.existsSync(settingsPath);
  const hasClaudeHome = hasSettings || fs.existsSync(claudeJsonPath);
  const hasClaudeCli = Boolean(discoverClaudeExecutable({ homeDir, env: sourceEnv }));
  if (!hasClaudeHome && !hasClaudeCli) return [];

  let providerId = "anthropic";
  const candidates: [string, string][] = [];
  if (hasSettings) {
    try {
      const raw = JSON.parse(fs.readFileSync(settingsPath, "utf8")) as Record<string, unknown>;
      const envMap =
        typeof raw.env === "object" && raw.env !== null ? (raw.env as Record<string, unknown>) : {};
      if (typeof envMap.ANTHROPIC_BASE_URL === "string") {
        try {
          providerId = new URL(envMap.ANTHROPIC_BASE_URL).hostname || "anthropic";
        } catch {
          // Keep default providerId.
        }
      }
      if (typeof raw.model === "string" && raw.model.trim()) {
        candidates.push([raw.model.trim(), "Claude Code 当前默认"]);
      }
      for (const [k, label] of [
        ["ANTHROPIC_MODEL", "Claude Code env 默认"],
        ["ANTHROPIC_DEFAULT_OPUS_MODEL", "Claude Code Opus"],
        ["ANTHROPIC_DEFAULT_SONNET_MODEL", "Claude Code Sonnet"],
        ["ANTHROPIC_DEFAULT_HAIKU_MODEL", "Claude Code Haiku"],
      ] as const) {
        const v = envMap[k];
        if (typeof v === "string" && v.trim()) candidates.push([v.trim(), label]);
      }
    } catch {
      // Fall back to standard Claude Code aliases below.
    }
  }
  // Always expose Claude Code's official built-in aliases when Claude Code is installed/configured.
  for (const [alias, label] of [
    ["sonnet", "Claude Code Sonnet 别名"],
    ["opus", "Claude Code Opus 别名"],
    ["haiku", "Claude Code Haiku 别名"],
  ] as const) {
    candidates.push([alias, label]);
  }
  const seen = new Set<string>();
  const out: ModelCatalogEntry[] = [];
  for (const [mid, label] of candidates) {
    const slotId = formatDynamicSlotId("claude_code", providerId, mid);
    if (seen.has(slotId)) continue;
    seen.add(slotId);
    out.push({
      platform: "claude_code",
      provider_id: providerId,
      provider_name: `Claude Code (${providerId})`,
      model_id: mid,
      model_name: `${mid} (${label})`,
      slot_id: slotId,
      source: "cli_config" as const,
      runnable: true,
    });
  }
  return out;
}

function scanCodexConfig(homeDir: string, sourceEnv: NodeJS.ProcessEnv = process.env): ModelCatalogEntry[] {
  const out: ModelCatalogEntry[] = [];
  const seen = new Set<string>();
  const codexDir = sourceEnv.CODEX_HOME?.trim() || path.join(homeDir, ".codex");
  const cfgPath = path.join(codexDir, "config.toml");
  let prov = "openai";

  if (fs.existsSync(cfgPath)) {
    try {
      const text = fs.readFileSync(cfgPath, "utf8");
      const provMatch = /^\s*model_provider\s*=\s*["']([^"']+)["']/m.exec(text);
      const modelMatch = /^\s*model\s*=\s*["']([^"']+)["']/m.exec(text);
      if (provMatch?.[1]) prov = provMatch[1];
      if (modelMatch?.[1]) {
        const mid = modelMatch[1];
        const slotId = formatDynamicSlotId("codex_cli", prov, mid);
        seen.add(slotId);
        out.push({
          platform: "codex_cli",
          provider_id: prov,
          provider_name: `Codex (${prov})`,
          model_id: mid,
          model_name: `${mid} (Codex 当前默认)`,
          slot_id: slotId,
          source: "cli_config",
          runnable: true,
        });
      }
    } catch {
      // Ignore unreadable config.toml.
    }
  }

  const cachePath = path.join(codexDir, "models_cache.json");
  if (fs.existsSync(cachePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cachePath, "utf8")) as {
        models?: { slug?: string; display_name?: string; visibility?: string }[];
      };
      for (const item of parsed.models ?? []) {
        if (item.visibility === "hide") continue;
        const slug = String(item.slug ?? "").trim();
        if (!slug) continue;
        const slotId = formatDynamicSlotId("codex_cli", prov, slug);
        if (seen.has(slotId)) continue;
        seen.add(slotId);
        const display = String(item.display_name ?? slug).trim() || slug;
        out.push({
          platform: "codex_cli",
          provider_id: prov,
          provider_name: `Codex (${prov})`,
          model_id: slug,
          model_name: display === slug ? slug : `${display} (${slug})`,
          slot_id: slotId,
          source: "cli_config",
          runnable: true,
        });
      }
    } catch {
      // Ignore unreadable models_cache.json.
    }
  }

  return out;
}

export async function collectModelCatalog(options: {
  slots: readonly ExecutorSlot[];
  probeHttp?: boolean;
  homeDir?: string;
  fetchImpl?: typeof fetch;
  sourceEnv?: NodeJS.ProcessEnv;
}): Promise<ModelCatalogSnapshot> {
  const entries: ModelCatalogEntry[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  const add = (e: ModelCatalogEntry): void => {
    if (!seen.has(e.slot_id)) {
      seen.add(e.slot_id);
      entries.push(e);
    }
  };

  for (const slot of options.slots) {
    if (slot.kind === "mock") {
      add({
        platform: "mock",
        provider_id: "builtin",
        provider_name: "离线演示模式",
        model_id: slot.scenario,
        model_name: "离线演示模式 (零成本)",
        slot_id: slot.slot_id,
        source: "builtin",
        runnable: true,
      });
    } else if (slot.kind === "harness_cli") {
      const prov = slot.provider ?? slot.harness_type;
      add({
        platform: slot.harness_type,
        provider_id: prov,
        provider_name: `已配置槽位 (${slot.harness_type})`,
        model_id: slot.model,
        model_name: `${slot.model} [${slot.slot_id}]`,
        slot_id: slot.slot_id,
        source: "configured_slot",
        runnable:
          slot.harness_type === "deepseek_harness" ||
          slot.harness_type === "codex_cli" ||
          slot.harness_type === "claude_code",
      });
    } else if (slot.kind === "openai_compatible") {
      add({
        platform: "openai_compatible",
        provider_id: slot.slot_id,
        provider_name: `OpenAI 兼容 (${slot.slot_id})`,
        model_id: slot.model,
        model_name: `${slot.model} [${slot.slot_id}]`,
        slot_id: slot.slot_id,
        source: "configured_slot",
        runnable: true,
      });
    }
  }

  const homeDir = options.homeDir ?? os.homedir();
  const env = options.sourceEnv ?? process.env;
  for (const e of [
    ...scanDshDefaultModel(homeDir),
    ...scanClaudeSettings(homeDir, env),
    ...scanCodexConfig(homeDir, env),
  ]) {
    add(e);
  }

  if (options.probeHttp) {
    const fetchFn = options.fetchImpl ?? fetch;
    for (const slot of options.slots) {
      if (slot.kind !== "openai_compatible") continue;
      const base = slot.base_url.replace(/\/+$/, "");
      const headers: Record<string, string> = {};
      if (slot.api_key_ref.startsWith("env:")) {
        const secret = resolveSecretEnvRef(slot.api_key_ref, env);
        if (secret) {
          headers.Authorization = `Bearer ${secret}`;
        } else if (!isLoopbackUrl(base)) {
          warnings.push(`Skipped /models probe for ${slot.slot_id}: env ${slot.api_key_ref.slice("env:".length)} unset`);
          continue;
        }
      }
      try {
        const resp = await fetchFn(`${base}/models`, { headers });
        if (!resp.ok) {
          warnings.push(`HTTP ${resp.status} probing ${slot.slot_id}/models`);
          continue;
        }
        const data = (await resp.json()) as { data?: { id?: string }[] };
        for (const item of (data.data ?? []).slice(0, 50)) {
          const mid = String(item.id ?? "").trim();
          if (!mid) continue;
          add({
            platform: "openai_compatible",
            provider_id: slot.slot_id,
            provider_name: `OpenAI 兼容 (${slot.slot_id})`,
            model_id: mid,
            model_name: mid,
            slot_id: formatDynamicSlotId("openai_compatible", slot.slot_id, mid),
            source: "http_models_api",
            runnable: true,
          });
        }
      } catch (err) {
        warnings.push(`Failed /models probe for ${slot.slot_id}: ${String(err)}`);
      }
    }
  }

  return { entries, warnings };
}

/**
 * Synchronously discover the highest-priority runnable real host model (Codex or DeepSeek Harness)
 * so first-time users never accidentally run `default-mock` when a real host model is signed in.
 */
export function discoverPreferredHostSlot(
  preferredPlatform: "codex_cli" | "deepseek_harness" | "claude_code" = "codex_cli",
  options?: { readonly homeDir?: string; readonly sourceEnv?: NodeJS.ProcessEnv },
): ModelCatalogEntry | null {
  const homeDir = options?.homeDir ?? os.homedir();
  const env = options?.sourceEnv ?? process.env;
  const codex = scanCodexConfig(homeDir, env).filter((e) => e.runnable);
  const dsh = scanDshDefaultModel(homeDir).filter((e) => e.runnable);
  const claude = scanClaudeSettings(homeDir, env).filter((e) => e.runnable);
  const ordered =
    preferredPlatform === "deepseek_harness"
      ? [...dsh, ...codex, ...claude]
      : preferredPlatform === "claude_code"
        ? [...claude, ...codex, ...dsh]
        : [...codex, ...claude, ...dsh];
  return ordered[0] ?? null;
}
