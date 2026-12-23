/** Public Adapters barrel export (imports ONLY domain/). */

export type { HarnessAdapter, McpToolCaller } from "./base.js";
export {
  DeepSeekHarnessAdapter,
  buildDshPatchYaml,
  normalizeDshJsonEvent,
  resolveSecretEnvRefs,
} from "./deepseek-harness.js";
export type { DshPatchOptions } from "./deepseek-harness.js";
export { MockAdapter, MockTurnContext } from "./mock-adapter.js";
export type { MockTurnHandler } from "./mock-adapter.js";
export { collectModelCatalog, formatDynamicSlotId } from "./model-catalog.js";
export type { ModelCatalogEntry, ModelCatalogSnapshot } from "./model-catalog.js";
export { OpenAICompatibleAdapter } from "./openai-compatible.js";
export { AdapterRouter, buildAdapterForSlot, parseDynamicSlotId } from "./router.js";
export type { ParsedDynamicSlot } from "./router.js";
