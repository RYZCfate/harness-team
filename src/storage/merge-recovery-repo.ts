/** Serialized merge queue and crash recovery reconciliation repository operations. */

import {
  RecordNotFoundError,
  redactText,
  type AgentRecord,
  type MergeQueueEntry,
  type RevisionRecord,
} from "../domain/index.js";
import { AgentTicketRepository } from "./agent-ticket-repo.js";
import { rowToMergeEntry, utcNowIso, type SqlRow } from "./mappers.js";

export interface EnqueueMergeInput {
  runId: string;
  ticketId: string;
  agentId: string;
  branchName: string;
  candidateSha: string;
  basedOnRevId: number;
  contractEpoch: number;
  priority?: number;
  actor?: string;
}

export interface CompleteMergeSuccessInput {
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

export class MergeRecoveryRepository extends AgentTicketRepository {
  enqueueMerge(input: EnqueueMergeInput): MergeQueueEntry {
    const now = utcNowIso();
    const priority = input.priority ?? 0;
    const queueId = this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare(
          `INSERT INTO merge_queue (
            run_id, ticket_id, agent_id, branch_name, candidate_sha,
            based_on_rev_id, contract_epoch, status, priority,
            attempt_count, enqueued_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, 0, ?)`,
        )
        .run(
          input.runId,
          input.ticketId,
          input.agentId,
          input.branchName,
          input.candidateSha,
          input.basedOnRevId,
          input.contractEpoch,
          priority,
          now,
        );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "MergeEnqueued",
        actor: input.actor ?? "system",
        agentId: input.agentId,
        revId: input.basedOnRevId,
        payload: { queue_id: id, ticket_id: input.ticketId, candidate_sha: input.candidateSha },
        createdAt: now,
      });
      return id;
    });
    return this.getMergeEntry(queueId);
  }

  getMergeEntry(queueId: number): MergeQueueEntry {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM merge_queue WHERE queue_id = ?")
      .get(queueId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Merge queue entry not found: ${queueId}`);
    }
    return rowToMergeEntry(row);
  }

  listInFlightMerges(runId: string): MergeQueueEntry[] {
    const rows = this.db
      .requireConn()
      .prepare(
        `SELECT * FROM merge_queue
         WHERE run_id = ? AND status IN ('verifying', 'merging')
         ORDER BY queue_id ASC`,
      )
      .all(runId) as SqlRow[];
    return rows.map(rowToMergeEntry);
  }

  /** Atomically claim the head queued merge item (`queued -> verifying`). */
  claimNextMerge(runId: string, actor = "merge_gate"): MergeQueueEntry | null {
    const now = utcNowIso();
    const claimedId = this.db.immediateTransaction((conn) => {
      const activeRow = conn
        .prepare(
          `SELECT queue_id FROM merge_queue
           WHERE run_id = ? AND status IN ('verifying', 'merging')
           LIMIT 1`,
        )
        .get(runId) as SqlRow | undefined;
      if (activeRow) {
        return null;
      }

      const nextRow = conn
        .prepare(
          `SELECT * FROM merge_queue
           WHERE run_id = ? AND status = 'queued'
           ORDER BY priority DESC, queue_id ASC
           LIMIT 1`,
        )
        .get(runId) as SqlRow | undefined;
      if (!nextRow) {
        return null;
      }

      const id = Number(nextRow.queue_id);
      conn
        .prepare(
          `UPDATE merge_queue
           SET status = 'verifying', attempt_count = attempt_count + 1
           WHERE queue_id = ?`,
        )
        .run(id);
      this.appendEventInTx(conn, {
        runId,
        eventType: "MergeClaimed",
        actor,
        agentId: String(nextRow.agent_id),
        payload: { queue_id: id, ticket_id: String(nextRow.ticket_id) },
        createdAt: now,
      });
      return id;
    });
    return claimedId === null ? null : this.getMergeEntry(claimedId);
  }

  markMergeMerging(queueId: number, actor = "merge_gate"): void {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare("UPDATE merge_queue SET status = 'merging' WHERE queue_id = ?").run(queueId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeCommitting",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId },
        createdAt: now,
      });
    });
  }

  /** Atomically record revision, mark ticket Merged, mark queue merged, and log event. */
  completeMergeSuccess(input: CompleteMergeSuccessInput): RevisionRecord {
    const entry = this.getMergeEntry(input.queueId);
    const now = utcNowIso();
    const revId = this.db.immediateTransaction((conn) => {
      const revRes = conn
        .prepare(
          `INSERT INTO revisions (
            run_id, git_sha, parent_sha, contract_epoch, source_ticket_id,
            source_agent_id, module_id, summary, rationale,
            fixed_bug_ids_json, files_changed_json, diff_stat, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          entry.runId,
          input.mergedSha,
          input.parentSha,
          entry.contractEpoch,
          entry.ticketId,
          entry.agentId,
          input.moduleId ?? null,
          input.summary,
          input.rationale ?? "",
          JSON.stringify([...(input.fixedBugIds ?? [])]),
          JSON.stringify([...(input.filesChanged ?? [])]),
          input.diffStat ?? "",
          now,
        );
      const id = Number(revRes.lastInsertRowid);

      conn
        .prepare(
          `UPDATE merge_queue
           SET status = 'merged', merged_rev_id = ?, finished_at = ?, last_error = NULL
           WHERE queue_id = ?`,
        )
        .run(id, now, input.queueId);
      conn
        .prepare(
          `UPDATE tickets
           SET state = 'Merged', consecutive_fails = 0, version = version + 1, updated_at = ?
           WHERE ticket_id = ?`,
        )
        .run(now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "RevisionMerged",
        actor: input.actor ?? "merge_gate",
        agentId: entry.agentId,
        revId: id,
        payload: {
          queue_id: input.queueId,
          ticket_id: entry.ticketId,
          merged_sha: input.mergedSha,
          files_changed: [...(input.filesChanged ?? [])],
        },
        createdAt: now,
      });
      return id;
    });
    return this.getRevision(revId);
  }

  markMergeRejected(queueId: number, error: string, actor = "merge_gate"): void {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    const safeErr = redactText(error);
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE merge_queue
           SET status = 'rejected', last_error = ?, finished_at = ?
           WHERE queue_id = ?`,
        )
        .run(safeErr, now, queueId);
      conn
        .prepare(
          `UPDATE tickets
           SET state = 'In_Progress', consecutive_fails = consecutive_fails + 1,
               last_failure_log = ?, version = version + 1, updated_at = ?
           WHERE ticket_id = ?`,
        )
        .run(safeErr, now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeRejected",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, error: safeErr },
        createdAt: now,
      });
    });
  }

  markMergeStale(queueId: number, reason: string, actor = "merge_gate"): void {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE merge_queue
           SET status = 'stale', last_error = ?, finished_at = ?
           WHERE queue_id = ?`,
        )
        .run(reason, now, queueId);
      conn
        .prepare(
          `UPDATE tickets
           SET state = 'In_Progress', version = version + 1, updated_at = ?
           WHERE ticket_id = ?`,
        )
        .run(now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeMarkedStale",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, reason },
        createdAt: now,
      });
    });
  }

  requeueMerge(queueId: number, reason: string, actor = "merge_gate"): void {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE merge_queue
           SET status = 'queued', last_error = ?, finished_at = NULL
           WHERE queue_id = ?`,
        )
        .run(reason, queueId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeRequeued",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, reason },
        createdAt: now,
      });
    });
  }

  reconcileAgentAfterCrash(
    agentId: string,
    snapshotPath: string | null,
    resetSha: string | null,
    actor = "recovery",
  ): AgentRecord {
    const agent = this.getAgent(agentId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE agents
           SET state = 'Idle', active_run_token = NULL, version = version + 1, updated_at = ?
           WHERE agent_id = ?`,
        )
        .run(now, agentId);
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentRecovered",
        actor,
        agentId,
        payload: { snapshot_path: snapshotPath, reset_sha: resetSha },
        createdAt: now,
      });
    });
    return this.getAgent(agentId);
  }

  recordRecoveryCompleted(
    runId: string,
    summary: Record<string, unknown>,
    actor = "recovery",
  ): number {
    const now = utcNowIso();
    return this.db.immediateTransaction((conn) =>
      this.appendEventInTx(conn, {
        runId,
        eventType: "RecoveryCompleted",
        actor,
        payload: summary,
        createdAt: now,
      }),
    );
  }
}
