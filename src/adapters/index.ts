/** Public Adapters barrel export (imports ONLY domain/). */

export type { HarnessAdapter, McpToolCaller } from "./base.js";
export {
  ClaudeCodeAdapter,
  buildClaudeExecArgs,
  buildClaudeMcpConfigJson,
  buildClaudeSettingsJson,
  evaluateClaudePreToolUse,
  normalizeClaudeJsonEvent,
  renderClaudePreToolUseHookScript,
} from "./claude-code.js";
export type { ClaudeExecArgsOptions, ClaudePreToolUseOutput } from "./claude-code.js";
export { CodexAppServerAdapter } from "./codex-app-server.js";
export {
  buildCodexAppServerConfigOverlay,
  evaluateCommandApproval,
  evaluateFileChangeApproval,
} from "./codex-approval-guard.js";
export type {
  CommandApprovalVerdict,
  FileApprovalVerdict,
} from "./codex-approval-guard.js";
export {
  CodexCliAdapter,
  buildCodexExecArgs,
  normalizeCodexJsonEvent,
} from "./codex-cli.js";
export type { CodexExecArgsOptions } from "./codex-cli.js";
export {
  DeepSeekHarnessAdapter,
  buildDshPatchYaml,
  normalizeDshJsonEvent,
  resolveSecretEnvRefs,
} from "./deepseek-harness.js";
export type { DshPatchOptions } from "./deepseek-harness.js";
export { MockAdapter, MockTurnContext } from "./mock-adapter.js";
export type { MockTurnHandler } from "./mock-adapter.js";
export {
  collectModelCatalog,
  discoverPreferredHostSlot,
  formatDynamicSlotId,
} from "./model-catalog.js";
export type { ModelCatalogEntry, ModelCatalogSnapshot } from "./model-catalog.js";
export { OpenAICompatibleAdapter } from "./openai-compatible.js";
export { AdapterRouter, buildAdapterForSlot, parseDynamicSlotId } from "./router.js";
export type { ParsedDynamicSlot } from "./router.js";
