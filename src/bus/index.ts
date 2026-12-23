/** Public CollaborationBus barrel export. */

export { BusBase } from "./bus-base.js";
export type {
  CollaborationBusOptions,
  MergeTriggerCallback,
  PlanApprovedCallback,
  WakeCallback,
} from "./bus-base.js";
export { CollaborationBus } from "./decision-ops.js";
export {
  SlidingWindowRateLimiter,
  detectWaitCycle,
  isBudgetExceeded,
  isFixRetryExceeded,
  shouldIncrementDebateRound,
} from "./guards.js";
export {
  AGENT_TRANSITIONS,
  TERMINAL_TICKET_STATES,
  TICKET_TRANSITIONS,
  canTransitionAgent,
  canTransitionTicket,
  validateAgentTransition,
  validateTicketTransition,
} from "./state-machine.js";
export { defaultFrozenPathsForRole } from "./work-ops.js";
export type { ProposedModuleInput } from "./work-ops.js";
