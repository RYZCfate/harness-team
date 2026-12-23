/** Public storage barrel export (SQLite WAL + RuntimeLock + StateRepository). */

export { Database } from "./database.js";
export { RuntimeLock } from "./lock.js";
export { SCHEMA_SQL } from "./schema.js";
export { StateRepository } from "./bus-decision-repo.js";
export type {
  AppendEventInput,
  AppendRevisionInput,
  CreateRunInput,
  UpsertModuleInput,
} from "./core-repo.js";
export type {
  CreateAgentInput,
  CreateTicketInput,
  SetAgentTurnStateInput,
  UpdateAgentWorkspaceInput,
  UpdateTicketStateInput,
} from "./agent-ticket-repo.js";
export type { CompleteMergeSuccessInput, EnqueueMergeInput } from "./merge-recovery-repo.js";
export type {
  AppendMessageInput,
  CreateDecisionInput,
  CreateThreadInput,
} from "./bus-decision-repo.js";
