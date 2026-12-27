/** Operational result records for Git Plane, Shadow Verifier, and Crash Recovery. */

import { randomUUID } from "node:crypto";

export function shortId(prefix: string, len = 8): string {
  return `${prefix}-${randomUUID().replace(/-/g, "").slice(0, len)}`;
}

export interface CompleteMergeInput {
  queueId: number;
  mergedSha: string;
  parentSha: string | null;
  summary: string;
  rationale?: string;
  moduleId?: string | null;
  fixedBugIds?: readonly string[];
  filesChanged?: readonly string[];
  diffStat?: string;
  actor?: string;
}

export interface WorktreeInfo {
  readonly path: string;
  readonly headSha: string | null;
  readonly branch: string | null;
  readonly detached: boolean;
  readonly prunable: boolean;
}

export interface ScopeCheckResult {
  readonly ok: boolean;
  readonly changedFiles: readonly string[];
  readonly outOfScope: readonly string[];
  readonly snapshotPath: string | null;
  readonly resetToSha: string | null;
}

export interface VerificationResult {
  readonly verificationRef: string;
  readonly testedAgainstRev: number;
  readonly testedAgainstSha: string;
  readonly passed: boolean;
  readonly exitCode: number;
  readonly logTail: string;
  readonly timedOut: boolean;
  readonly conflictFiles: readonly string[];
}

export interface FreshnessCheckResult {
  readonly testedRevId: number;
  readonly testedSha: string;
  readonly stillReproduces: boolean;
  readonly exitCode: number;
  readonly resolution: "Reproduced" | "Auto_Closed_Stale";
  readonly logTail: string;
  readonly timedOut: boolean;
}

export interface MergeOutcome {
  readonly queueId: number;
  readonly ticketId: string;
  readonly status: "merged" | "rejected" | "stale" | "cas_conflict";
  readonly revId?: number;
  readonly mergedSha?: string;
  readonly reason?: string;
  readonly logTail?: string;
}

export interface RecoveryReport {
  readonly runId: string;
  readonly cleanedShadows: readonly string[];
  readonly cleanedOrphans: readonly string[];
  readonly backfilledMergeIds: readonly number[];
  readonly requeuedMergeIds: readonly number[];
  readonly recoveredAgentIds: readonly string[];
  readonly snapshotPaths: readonly string[];
}
