/** Domain literal unions matching SQLite CHECK constraints verbatim. */

export type RunStatus =
  | "bootstrapping"
  | "awaiting_plan"
  | "running"
  | "paused"
  | "awaiting_delivery"
  | "delivered"
  | "stopped"
  | "failed";

export type AgentRole = "architect" | "developer" | "qa" | "reviewer" | "bugfix";

export type AgentState = "Idle" | "Working" | "Waiting" | "Blocked_Human" | "Paused" | "Error";

export type TicketKind = "plan" | "feature" | "bug" | "contract_change" | "review" | "scope_grant";

export type TicketState =
  | "Open"
  | "In_Progress"
  | "Waiting"
  | "In_Review"
  | "Queued_Merge"
  | "Merged"
  | "Auto_Closed_Stale"
  | "Blocked_Human"
  | "Cancelled";

export type ThreadKind = "question" | "debate" | "contract_consensus" | "review";

export type ThreadState = "Open" | "Consensus" | "Escalated_Human" | "Resolved_Human" | "Closed";

export type MessageKind =
  | "delegate"
  | "ask"
  | "reply"
  | "review"
  | "bug"
  | "contract"
  | "human_interject"
  | "system";

export type MessageStance = "neutral" | "proposal" | "agree" | "disagree";

export type WaitEdgeState = "active" | "resolved" | "deadlocked" | "cancelled";

export type MergeQueueStatus =
  | "queued"
  | "verifying"
  | "merging"
  | "merged"
  | "rejected"
  | "stale"
  | "cancelled";

export type DecisionTriggerReason =
  | "plan_approval"
  | "debate_exceeded"
  | "fix_retries_exceeded"
  | "deadlock_detected"
  | "scope_violation"
  | "budget_exceeded"
  | "agent_escalated"
  | "delivery_approval";

export type DecisionTargetType = "run" | "thread" | "ticket" | "agent";

export type DecisionStatus = "open" | "resolved" | "cancelled";

export type IsolationMode = "write_guard" | "strict_sparse";
