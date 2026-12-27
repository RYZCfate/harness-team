/** Public in-process Runtime Orchestrator & LayeredConfigStore barrel export. */

export { LayeredConfigStore } from "./config-store.js";
export { ControlToolService, extractConfigPatch } from "./control-tools.js";
export {
  discoverHostInventory,
  discoveredMcpToConfig,
  resolveHostAndRegistryMcps,
} from "./host-inventory.js";
export type {
  DiscoveredMcpServer,
  DiscoveredPlugin,
  DiscoveredSkill,
  HostInventory,
} from "./host-inventory.js";
export {
  DEFAULT_MAX_JSON_BODY_BYTES,
  PayloadTooLargeError,
  bindLoopbackServer,
  closeHttpServer,
  isAllowedLoopbackOrigin,
  readJsonBody,
  sendJson,
  setLoopbackCorsHeaders,
} from "./loopback-http.js";
export { TeamOrchestrator } from "./orchestrator.js";
export {
  AGENT_STATE_LABELS,
  KEY_DECISION_RE,
  ROLE_LABELS,
  RUN_STATUS_LABELS,
  isKeyDiscussionMessage,
  summarizeRunSnapshot,
} from "./presentation.js";
export { detectProjectVerificationCommand } from "./verify-detector.js";
export type { DetectedVerification } from "./verify-detector.js";
export type {
  LiveSubscriber,
  LiveUpdateEvent,
  RunSession,
  RunSnapshot,
  StartRunOptions,
  ThreadWithMessages,
} from "./orchestrator.js";
