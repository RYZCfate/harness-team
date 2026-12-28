/** Public Git Plane barrel export (sole Git write execution plane). */

export { CrashRecovery } from "./recovery.js";
export type { CrashRecoveryOptions } from "./recovery.js";
export {
  deliverToTargetBranch,
  getIntegrationSummaryDiff,
  getRevisionDiff,
  isWorkingTreeClean,
} from "./delivery.js";
export type { IntegrationSummaryDiff } from "./delivery.js";
export { MergeGate } from "./merge-gate.js";
export type { BeforeCasHook, MergeGateOptions } from "./merge-gate.js";
export {
  EXCLUDE_ENTRY,
  RUNTIME_DIR_NAME,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "./repo-hygiene.js";
export type { IntegrationBranchInfo } from "./repo-hygiene.js";
export { GitRunner } from "./runner.js";
export type { GitCmdResult, GitRunOptions, GitRunnerConfig } from "./runner.js";
export { ScopeGuard } from "./scope-guard.js";
export type { AuditScopeInput, ExportSnapshotInput } from "./scope-guard.js";
export {
  DEFAULT_HIDDEN_TEST_DIRS,
  DEFAULT_SHARED_READONLY,
  WorktreeManager,
  normalizeFsPath,
  removeDirRecursive,
  sameFsPath,
} from "./worktree.js";
export type { CreateAgentWorktreeOptions } from "./worktree.js";
export type {
  CompleteMergeInput,
  DirectoryVerifierPort,
  InstanceLockPort,
  MergeStorePort,
  RecoveryStorePort,
} from "./protocols.js";
