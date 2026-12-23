/** Dependency-inversion ports keeping git-plane strictly decoupled from storage and verifier. */

import type {
  AgentRecord,
  MergeQueueEntry,
  RevisionRecord,
  RunRecord,
  TicketRecord,
  VerificationResult,
} from "../domain/index.js";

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

export interface MergeStorePort {
  getRun(runId: string): RunRecord;
  getTicket(ticketId: string): TicketRecord;
  claimNextMerge(runId: string, actor?: string): MergeQueueEntry | null;
  markMergeMerging(queueId: number, actor?: string): void;
  completeMergeSuccess(input: CompleteMergeInput): RevisionRecord;
  markMergeRejected(queueId: number, error: string, actor?: string): void;
  markMergeStale(queueId: number, reason: string, actor?: string): void;
  requeueMerge(queueId: number, reason: string, actor?: string): void;
}

export interface RecoveryStorePort {
  getRun(runId: string): RunRecord;
  getTicket(ticketId: string): TicketRecord;
  listAgents(runId: string): AgentRecord[];
  listAgentsWithActiveTurn(runId: string): AgentRecord[];
  listInFlightMerges(runId: string): MergeQueueEntry[];
  completeMergeSuccess(input: CompleteMergeInput): RevisionRecord;
  requeueMerge(queueId: number, reason: string, actor?: string): void;
  reconcileAgentAfterCrash(
    agentId: string,
    snapshotPath: string | null,
    resetSha: string | null,
    actor?: string,
  ): AgentRecord;
  recordRecoveryCompleted(
    runId: string,
    summary: Record<string, unknown>,
    actor?: string,
  ): number;
}

export interface DirectoryVerifierPort {
  verifyInDirectory(
    cwd: string,
    command: readonly string[] | string,
    options: {
      testedAgainstRev: number;
      testedAgainstSha: string;
      timeoutSeconds?: number;
    },
  ): Promise<VerificationResult>;
}

export interface InstanceLockPort {
  readonly isLocked: boolean;
  acquire(): void;
}
