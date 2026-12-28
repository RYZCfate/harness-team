/** Model token pricing & KV-cache usage breakdown estimator (pure domain, zero I/O). */

export interface ModelRatesPerMillion {
  readonly inputUsd: number;
  readonly cachedInputUsd: number;
  readonly outputUsd: number;
}

export interface UsageBreakdown {
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly outputTokens: number;
  readonly totalTokens: number;
  readonly costUsd: number;
}

const MODEL_RATE_RULES: readonly (readonly [RegExp, ModelRatesPerMillion])[] = [
  [/deepseek.*(reasoner|r1)/i, { inputUsd: 0.55, cachedInputUsd: 0.14, outputUsd: 2.19 }],
  [/deepseek/i, { inputUsd: 0.28, cachedInputUsd: 0.028, outputUsd: 0.42 }],
  [/(gpt-5.*mini|o4-mini|o3-mini|gpt-4\.1-mini|gpt-4o-mini)/i, { inputUsd: 0.4, cachedInputUsd: 0.1, outputUsd: 1.6 }],
  [/(gpt-5|codex)/i, { inputUsd: 2.5, cachedInputUsd: 0.25, outputUsd: 10.0 }],
  [/(gpt-4\.1|gpt-4o|o3|o1)/i, { inputUsd: 2.0, cachedInputUsd: 0.5, outputUsd: 8.0 }],
  [/^(opus|claude.*opus)/i, { inputUsd: 15.0, cachedInputUsd: 1.5, outputUsd: 75.0 }],
  [/^(haiku|claude.*haiku)/i, { inputUsd: 0.8, cachedInputUsd: 0.08, outputUsd: 4.0 }],
  [/^(sonnet|claude)/i, { inputUsd: 3.0, cachedInputUsd: 0.3, outputUsd: 15.0 }],
  [/gemini.*flash/i, { inputUsd: 0.15, cachedInputUsd: 0.0375, outputUsd: 0.6 }],
  [/gemini/i, { inputUsd: 1.25, cachedInputUsd: 0.31, outputUsd: 10.0 }],
];

const DEFAULT_FALLBACK_RATES: ModelRatesPerMillion = {
  inputUsd: 1.5,
  cachedInputUsd: 0.3,
  outputUsd: 6.0,
};

export function resolveModelRates(model: string): ModelRatesPerMillion {
  const m = String(model || "").trim();
  for (const [re, rates] of MODEL_RATE_RULES) {
    if (re.test(m)) return rates;
  }
  return DEFAULT_FALLBACK_RATES;
}

export function estimateTokenCostUsd(input: {
  readonly model: string;
  readonly inputTokens: number;
  readonly cachedInputTokens?: number;
  readonly outputTokens: number;
}): number {
  const rates = resolveModelRates(input.model);
  const totalIn = Math.max(0, Number(input.inputTokens) || 0);
  const cachedIn = Math.min(totalIn, Math.max(0, Number(input.cachedInputTokens) || 0));
  const uncachedIn = Math.max(0, totalIn - cachedIn);
  const out = Math.max(0, Number(input.outputTokens) || 0);
  const cost =
    (uncachedIn * rates.inputUsd +
      cachedIn * rates.cachedInputUsd +
      out * rates.outputUsd) /
    1_000_000;
  return Number(cost.toFixed(6));
}

function readNum(obj: Readonly<Record<string, unknown>>, ...keys: string[]): number {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) return v;
  }
  return 0;
}

/**
 * Normalize usage objects across OpenAI, Codex App Server, DeepSeek, and Anthropic APIs,
 * extracting `cachedInputTokens` and computing estimated USD cost.
 */
export function extractUsageBreakdown(
  rawUsage: Readonly<Record<string, unknown>> | null | undefined,
  model: string,
): UsageBreakdown {
  if (!rawUsage || typeof rawUsage !== "object") {
    return { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, totalTokens: 0, costUsd: 0 };
  }
  const details =
    typeof rawUsage.prompt_tokens_details === "object" && rawUsage.prompt_tokens_details !== null
      ? (rawUsage.prompt_tokens_details as Record<string, unknown>)
      : typeof rawUsage.input_tokens_details === "object" && rawUsage.input_tokens_details !== null
        ? (rawUsage.input_tokens_details as Record<string, unknown>)
        : {};

  const cacheReadAnthropic = readNum(rawUsage, "cache_read_input_tokens");
  const cacheCreateAnthropic = readNum(rawUsage, "cache_creation_input_tokens");
  const cacheHit = readNum(
    rawUsage,
    "cachedInputTokens",
    "cached_input_tokens",
    "prompt_cache_hit_tokens",
    "cache_read_input_tokens",
    "cachedTokens",
  ) || readNum(details, "cached_tokens", "cachedTokens");

  const cacheMiss = readNum(rawUsage, "prompt_cache_miss_tokens");
  let inputTokens = readNum(rawUsage, "inputTokens", "input_tokens", "prompt_tokens", "promptTokens");
  // Anthropic APIs report `input_tokens` as uncached-only; add cache read/creation for total input.
  if (cacheReadAnthropic > 0 || cacheCreateAnthropic > 0) {
    inputTokens += cacheReadAnthropic + cacheCreateAnthropic;
  }
  if (inputTokens === 0 && (cacheHit > 0 || cacheMiss > 0)) {
    inputTokens = cacheHit + cacheMiss;
  }
  const outputTokens = readNum(
    rawUsage,
    "outputTokens",
    "output_tokens",
    "completion_tokens",
    "completionTokens",
  );
  const explicitTotal = readNum(rawUsage, "totalTokens", "total_tokens");
  const totalTokens = explicitTotal > 0 ? explicitTotal : inputTokens + outputTokens;
  if (inputTokens === 0 && outputTokens === 0 && totalTokens > 0) {
    inputTokens = totalTokens;
  }
  const cachedInputTokens = Math.min(inputTokens, cacheHit);
  const explicitCost = readNum(rawUsage, "costUsd", "cost_usd", "totalCostUsd", "total_cost_usd");
  const costUsd =
    explicitCost > 0
      ? explicitCost
      : estimateTokenCostUsd({ model, inputTokens, cachedInputTokens, outputTokens });

  return { inputTokens, cachedInputTokens, outputTokens, totalTokens, costUsd };
}
