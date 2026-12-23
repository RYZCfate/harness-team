/** Core persistent entity records mirrored 1:1 in SQLite projection tables. */

import type {
  AgentRole,
  AgentState,
  DecisionStatus,
  DecisionTargetType,
  DecisionTriggerReason,
  MergeQueueStatus,
  MessageKind,
  MessageStance,
  RunStatus,
  ThreadKind,
  ThreadState,
  TicketKind,
  TicketState,
  WaitEdgeState,
} from "./enums.js";

export interface RunRecord {
  readonly runId: string;
  readonly goal: string;
  readonly repoRoot: string;
  readonly sourceBranch: string;
  readonly sourceHeadSha: string;
  readonly integrationBranch: string;
  readonly status: RunStatus;
  readonly contractEpoch: number;
  readonly profileSnapshot: string;
  readonly totalCostUsd: number;
  readonly totalTokens: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RevisionRecord {
  readonly revId: number;
  readonly runId: string;
  readonly gitSha: string;
  readonly parentSha: string | null;
  readonly contractEpoch: number;
  readonly sourceTicketId: string | null;
  readonly sourceAgentId: string | null;
  readonly moduleId: string | null;
  readonly summary: string;
  readonly rationale: string;
  readonly fixedBugIds: readonly string[];
  readonly filesChanged: readonly string[];
  readonly diffStat: string;
  readonly createdAt: string;
}

export interface ModuleRecord {
  readonly moduleId: string;
  readonly runId: string;
  readonly name: string;
  readonly writeScope: readonly string[];
  readonly contractPaths: readonly string[];
  readonly dependsOn: readonly string[];
}

export interface AgentRecord {
  readonly agentId: string;
  readonly runId: string;
  readonly role: AgentRole;
  readonly moduleId: string | null;
  readonly slotId: string;
  readonly state: AgentState;
  readonly worktreePath: string | null;
  readonly branchName: string | null;
  readonly currentRevId: number;
  readonly lastGreenSha: string | null;
  readonly nativeSessionId: string | null;
  readonly activeRunToken: string | null;
  readonly writeScope: readonly string[];
  readonly readContracts: readonly string[];
  readonly version: number;
  readonly updatedAt: string;
}

export interface TicketRecord {
  readonly ticketId: string;
  readonly runId: string;
  readonly kind: TicketKind;
  readonly title: string;
  readonly objective: string;
  readonly moduleId: string | null;
  readonly creatorAgentId: string;
  readonly assigneeAgentId: string;
  readonly state: TicketState;
  readonly basedOnRevId: number;
  readonly basedOnSha: string;
  readonly contractEpoch: number;
  readonly reproCommand: string | null;
  readonly consecutiveFails: number;
  readonly lastFailureLog: string;
  readonly humanGuidance: string;
  readonly candidateSha: string | null;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ThreadRecord {
  readonly threadId: string;
  readonly runId: string;
  readonly kind: ThreadKind;
  readonly topic: string;
  readonly relatedTicketId: string | null;
  readonly state: ThreadState;
  readonly debateRound: number;
  readonly maxRounds: number;
  readonly requiredVoters: readonly string[];
  readonly votes: Readonly<Record<string, string>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MessageRecord {
  readonly msgId: number;
  readonly threadId: string;
  readonly runId: string;
  readonly senderId: string;
  readonly recipientId: string | null;
  readonly kind: MessageKind;
  readonly stance: MessageStance | null;
  readonly content: string;
  readonly basedOnRevId: number;
  readonly commitSha: string | null;
  readonly isRead: boolean;
  readonly createdAt: string;
}

export interface WaitEdgeRecord {
  readonly edgeId: number;
  readonly runId: string;
  readonly waiterAgentId: string;
  readonly targetAgentId: string;
  readonly threadId: string;
  readonly state: WaitEdgeState;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export interface MergeQueueEntry {
  readonly queueId: number;
  readonly runId: string;
  readonly ticketId: string;
  readonly agentId: string;
  readonly branchName: string;
  readonly candidateSha: string;
  readonly basedOnRevId: number;
  readonly contractEpoch: number;
  readonly status: MergeQueueStatus;
  readonly priority: number;
  readonly attemptCount: number;
  readonly mergedRevId: number | null;
  readonly lastError: string | null;
  readonly enqueuedAt: string;
  readonly finishedAt: string | null;
}

export interface HumanDecisionRecord {
  readonly decisionId: string;
  readonly runId: string;
  readonly triggerReason: DecisionTriggerReason;
  readonly targetType: DecisionTargetType;
  readonly targetId: string;
  readonly status: DecisionStatus;
  readonly title: string;
  readonly summary: string;
  readonly evidence: Readonly<Record<string, unknown>>;
  readonly options: readonly string[];
  readonly chosenOption: string | null;
  readonly humanGuidance: string | null;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export interface EventRecord {
  readonly seq: number;
  readonly runId: string;
  readonly eventType: string;
  readonly actor: string;
  readonly agentId: string | null;
  readonly revId: number | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
}
