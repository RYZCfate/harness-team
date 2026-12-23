/** Public in-process Runtime Orchestrator & LayeredConfigStore barrel export. */

export { LayeredConfigStore } from "./config-store.js";
export {
  discoverHostInventory,
  discoveredMcpToConfig,
  resolveHostAndRegistryMcps,
} from "./host-inventory.js";
export type { DiscoveredMcpServer, DiscoveredSkill, HostInventory } from "./host-inventory.js";
export { TeamOrchestrator } from "./orchestrator.js";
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
