/** Repository operations for threads, messages, wait_edges, human_decisions, and usage. */

import {
  RecordNotFoundError,
  StorageError,
  redactText,
  type DecisionTargetType,
  type DecisionTriggerReason,
  type HumanDecisionRecord,
  type MessageKind,
  type MessageRecord,
  type MessageStance,
  type RunRecord,
  type ThreadKind,
  type ThreadRecord,
  type ThreadState,
  type TicketRecord,
  type TicketState,
  type WaitEdgeRecord,
  type WaitEdgeState,
} from "../domain/index.js";
import {
  rowToDecision,
  rowToMessage,
  rowToThread,
  rowToWaitEdge,
  utcNowIso,
  type SqlRow,
} from "./mappers.js";
import { MergeRecoveryRepository } from "./merge-recovery-repo.js";

export interface CreateThreadInput {
  threadId: string;
  runId: string;
  kind: ThreadKind;
  topic: string;
  maxRounds: number;
  relatedTicketId?: string | null;
  requiredVoters?: readonly string[];
  actor?: string;
}

export interface AppendMessageInput {
  threadId: string;
  runId: string;
  senderId: string;
  kind: MessageKind;
  content: string;
  basedOnRevId: number;
  recipientId?: string | null;
  stance?: MessageStance | null;
  commitSha?: string | null;
}

export interface CreateDecisionInput {
  decisionId: string;
  runId: string;
  triggerReason: DecisionTriggerReason;
  targetType: DecisionTargetType;
  targetId: string;
  title: string;
  summary: string;
  options: readonly string[];
  evidence?: Record<string, unknown>;
  actor?: string;
}

export class StateRepository extends MergeRecoveryRepository {
  createThread(input: CreateThreadInput): ThreadRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `INSERT INTO threads (
            thread_id, run_id, kind, topic, related_ticket_id, state,
            debate_round, max_rounds, required_voters_json, votes_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'Open', 0, ?, ?, '{}', ?, ?)`,
        )
        .run(
          input.threadId,
          input.runId,
          input.kind,
          redactText(input.topic),
          input.relatedTicketId ?? null,
          input.maxRounds,
          JSON.stringify([...(input.requiredVoters ?? [])]),
          now,
          now,
        );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "ThreadCreated",
        actor: input.actor ?? "bus",
        payload: { thread_id: input.threadId, kind: input.kind, topic: input.topic },
        createdAt: now,
      });
    });
    return this.getThread(input.threadId);
  }

  getThread(threadId: string): ThreadRecord {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM threads WHERE thread_id = ?")
      .get(threadId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Thread not found: ${threadId}`);
    }
    return rowToThread(row);
  }

  listThreads(runId: string): ThreadRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM threads WHERE run_id = ? ORDER BY created_at ASC")
      .all(runId) as SqlRow[];
    return rows.map(rowToThread);
  }

  updateThread(
    threadId: string,
    patch: {
      state?: ThreadState;
      debateRound?: number;
      votes?: Readonly<Record<string, string>>;
      actor?: string;
    },
  ): ThreadRecord {
    const thread = this.getThread(threadId);
    const newState = patch.state ?? thread.state;
    const newRound = patch.debateRound ?? thread.debateRound;
    const newVotes = patch.votes ?? thread.votes;
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE threads
           SET state = ?, debate_round = ?, votes_json = ?, updated_at = ?
           WHERE thread_id = ?`,
        )
        .run(newState, newRound, JSON.stringify(newVotes), now, threadId);
      this.appendEventInTx(conn, {
        runId: thread.runId,
        eventType: "ThreadUpdated",
        actor: patch.actor ?? "bus",
        payload: { thread_id: threadId, state: newState, debate_round: newRound },
        createdAt: now,
      });
    });
    return this.getThread(threadId);
  }

  appendMessage(input: AppendMessageInput): MessageRecord {
    const now = utcNowIso();
    const safeContent = redactText(input.content);
    const msgId = this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare(
          `INSERT INTO messages (
            thread_id, run_id, sender_id, recipient_id, kind, stance,
            content, based_on_rev_id, commit_sha, is_read, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .run(
          input.threadId,
          input.runId,
          input.senderId,
          input.recipientId ?? null,
          input.kind,
          input.stance ?? null,
          safeContent,
          input.basedOnRevId,
          input.commitSha ?? null,
          now,
        );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "MessagePosted",
        actor: input.senderId,
        agentId: input.recipientId ?? null,
        revId: input.basedOnRevId,
        payload: {
          msg_id: id,
          thread_id: input.threadId,
          kind: input.kind,
          stance: input.stance ?? null,
          recipient_id: input.recipientId ?? null,
        },
        createdAt: now,
      });
      return id;
    });
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM messages WHERE msg_id = ?")
      .get(msgId) as SqlRow | undefined;
    if (!row) {
      throw new StorageError(`Inserted message missing: ${msgId}`);
    }
    return rowToMessage(row);
  }

  listThreadMessages(threadId: string): MessageRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM messages WHERE thread_id = ? ORDER BY msg_id ASC")
      .all(threadId) as SqlRow[];
    return rows.map(rowToMessage);
  }

  listUnreadMessages(runId: string, agentId: string): MessageRecord[] {
    const rows = this.db
      .requireConn()
      .prepare(
        `SELECT * FROM messages
         WHERE run_id = ? AND is_read = 0
           AND (recipient_id = ? OR (recipient_id IS NULL AND sender_id != ?))
         ORDER BY msg_id ASC`,
      )
      .all(runId, agentId, agentId) as SqlRow[];
    return rows.map(rowToMessage);
  }

  markMessagesRead(runId: string, msgIds: readonly number[], actor = "scheduler"): void {
    if (msgIds.length === 0) {
      return;
    }
    const now = utcNowIso();
    const placeholders = msgIds.map(() => "?").join(",");
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(`UPDATE messages SET is_read = 1 WHERE run_id = ? AND msg_id IN (${placeholders})`)
        .run(runId, ...msgIds);
      this.appendEventInTx(conn, {
        runId,
        eventType: "MessagesMarkedRead",
        actor,
        payload: { msg_ids: [...msgIds] },
        createdAt: now,
      });
    });
  }

  insertWaitEdge(input: {
    runId: string;
    waiterAgentId: string;
    targetAgentId: string;
    threadId: string;
    actor?: string;
  }): WaitEdgeRecord {
    const now = utcNowIso();
    let edgeId: number;
    try {
      edgeId = this.db.immediateTransaction((conn) => {
        const res = conn
          .prepare(
            `INSERT INTO wait_edges (
              run_id, waiter_agent_id, target_agent_id, thread_id, state, created_at
            ) VALUES (?, ?, ?, ?, 'active', ?)`,
          )
          .run(input.runId, input.waiterAgentId, input.targetAgentId, input.threadId, now);
        const id = Number(res.lastInsertRowid);
        this.appendEventInTx(conn, {
          runId: input.runId,
          eventType: "WaitEdgeCreated",
          actor: input.actor ?? "bus",
          agentId: input.waiterAgentId,
          payload: {
            edge_id: id,
            waiter: input.waiterAgentId,
            target: input.targetAgentId,
            thread_id: input.threadId,
          },
          createdAt: now,
        });
        return id;
      });
    } catch (err) {
      throw new StorageError(`Invalid or duplicate active wait edge: ${String(err)}`);
    }
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM wait_edges WHERE edge_id = ?")
      .get(edgeId) as SqlRow | undefined;
    if (!row) {
      throw new StorageError(`Inserted wait edge missing: ${edgeId}`);
    }
    return rowToWaitEdge(row);
  }

  listActiveWaitEdges(runId: string): WaitEdgeRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM wait_edges WHERE run_id = ? AND state = 'active' ORDER BY edge_id ASC")
      .all(runId) as SqlRow[];
    return rows.map(rowToWaitEdge);
  }

  listAgentActiveWaits(runId: string, waiterAgentId: string): WaitEdgeRecord[] {
    const rows = this.db
      .requireConn()
      .prepare(
        `SELECT * FROM wait_edges
         WHERE run_id = ? AND waiter_agent_id = ? AND state = 'active'
         ORDER BY edge_id ASC`,
      )
      .all(runId, waiterAgentId) as SqlRow[];
    return rows.map(rowToWaitEdge);
  }

  resolveWaitEdgesForThread(
    runId: string,
    threadId: string,
    responderAgentId: string,
    actor = "bus",
  ): WaitEdgeRecord[] {
    const now = utcNowIso();
    const resolvedIds = this.db.immediateTransaction((conn) => {
      const rows = conn
        .prepare(
          `SELECT edge_id FROM wait_edges
           WHERE run_id = ? AND thread_id = ? AND target_agent_id = ? AND state = 'active'`,
        )
        .all(runId, threadId, responderAgentId) as SqlRow[];
      if (rows.length === 0) {
        return [] as number[];
      }
      const ids = rows.map((r) => Number(r.edge_id));
      const placeholders = ids.map(() => "?").join(",");
      conn
        .prepare(
          `UPDATE wait_edges SET state = 'resolved', resolved_at = ?
           WHERE edge_id IN (${placeholders})`,
        )
        .run(now, ...ids);
      this.appendEventInTx(conn, {
        runId,
        eventType: "WaitEdgesResolved",
        actor,
        agentId: responderAgentId,
        payload: { thread_id: threadId, edge_ids: ids },
        createdAt: now,
      });
      return ids;
    });
    if (resolvedIds.length === 0) {
      return [];
    }
    const placeholders = resolvedIds.map(() => "?").join(",");
    const updated = this.db
      .requireConn()
      .prepare(`SELECT * FROM wait_edges WHERE edge_id IN (${placeholders}) ORDER BY edge_id ASC`)
      .all(...resolvedIds) as SqlRow[];
    return updated.map(rowToWaitEdge);
  }

  markWaitEdgesState(
    runId: string,
    edgeIds: readonly number[],
    state: WaitEdgeState,
    actor = "bus",
  ): void {
    if (edgeIds.length === 0) {
      return;
    }
    const now = utcNowIso();
    const placeholders = edgeIds.map(() => "?").join(",");
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE wait_edges SET state = ?, resolved_at = ?
           WHERE run_id = ? AND edge_id IN (${placeholders})`,
        )
        .run(state, now, runId, ...edgeIds);
      this.appendEventInTx(conn, {
        runId,
        eventType: "WaitEdgesStateChanged",
        actor,
        payload: { edge_ids: [...edgeIds], state },
        createdAt: now,
      });
    });
  }

  createHumanDecision(input: CreateDecisionInput): HumanDecisionRecord {
    const now = utcNowIso();
    const safeEvidence = redactText(JSON.stringify(input.evidence ?? {}));
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `INSERT INTO human_decisions (
            decision_id, run_id, trigger_reason, target_type, target_id,
            status, title, summary, evidence_json, options_json, created_at
          ) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
        )
        .run(
          input.decisionId,
          input.runId,
          input.triggerReason,
          input.targetType,
          input.targetId,
          redactText(input.title),
          redactText(input.summary),
          safeEvidence,
          JSON.stringify([...input.options]),
          now,
        );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "HumanDecisionOpened",
        actor: input.actor ?? "bus",
        payload: {
          decision_id: input.decisionId,
          trigger_reason: input.triggerReason,
          target_type: input.targetType,
          target_id: input.targetId,
        },
        createdAt: now,
      });
    });
    return this.getHumanDecision(input.decisionId);
  }

  getHumanDecision(decisionId: string): HumanDecisionRecord {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM human_decisions WHERE decision_id = ?")
      .get(decisionId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Human decision not found: ${decisionId}`);
    }
    return rowToDecision(row);
  }

  listOpenDecisions(runId: string): HumanDecisionRecord[] {
    const rows = this.db
      .requireConn()
      .prepare(
        `SELECT * FROM human_decisions
         WHERE run_id = ? AND status = 'open'
         ORDER BY created_at ASC`,
      )
      .all(runId) as SqlRow[];
    return rows.map(rowToDecision);
  }

  resolveHumanDecision(
    decisionId: string,
    chosenOption: string,
    humanGuidance: string | null = null,
    actor = "human",
  ): HumanDecisionRecord {
    const decision = this.getHumanDecision(decisionId);
    const now = utcNowIso();
    const safeGuidance = humanGuidance !== null ? redactText(humanGuidance) : null;
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE human_decisions
           SET status = 'resolved', chosen_option = ?, human_guidance = ?, resolved_at = ?
           WHERE decision_id = ?`,
        )
        .run(chosenOption, safeGuidance, now, decisionId);
      this.appendEventInTx(conn, {
        runId: decision.runId,
        eventType: "HumanDecisionResolved",
        actor,
        payload: { decision_id: decisionId, chosen_option: chosenOption, target_id: decision.targetId },
        createdAt: now,
      });
    });
    return this.getHumanDecision(decisionId);
  }

  updateTicketHumanGuidance(
    ticketId: string,
    humanGuidance: string,
    state: TicketState,
    resetFails = false,
    actor = "human",
  ): TicketRecord {
    const ticket = this.getTicket(ticketId);
    const now = utcNowIso();
    const newFails = resetFails ? 0 : ticket.consecutiveFails;
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `UPDATE tickets
           SET state = ?, human_guidance = ?, consecutive_fails = ?,
               version = version + 1, updated_at = ?
           WHERE ticket_id = ?`,
        )
        .run(state, redactText(humanGuidance), newFails, now, ticketId);
      this.appendEventInTx(conn, {
        runId: ticket.runId,
        eventType: "TicketHumanGuidanceInjected",
        actor,
        agentId: ticket.assigneeAgentId,
        payload: { ticket_id: ticketId, state, reset_fails: resetFails },
        createdAt: now,
      });
    });
    return this.getTicket(ticketId);
  }

  addRunUsage(runId: string, tokens: number, costUsd: number, actor = "scheduler"): RunRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare(
          `UPDATE runs
           SET total_tokens = total_tokens + ?, total_cost_usd = total_cost_usd + ?,
               updated_at = ?
           WHERE run_id = ?`,
        )
        .run(tokens, costUsd, now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      this.appendEventInTx(conn, {
        runId,
        eventType: "RunUsageRecorded",
        actor,
        payload: { tokens, cost_usd: costUsd },
        createdAt: now,
      });
    });
    return this.getRun(runId);
  }

  recordEvent(
    runId: string,
    eventType: string,
    actor: string,
    options?: { agentId?: string | null; revId?: number | null; payload?: Record<string, unknown> },
  ): number {
    return this.db.immediateTransaction((conn) =>
      this.appendEventInTx(conn, {
        runId,
        eventType,
        actor,
        agentId: options?.agentId ?? null,
        revId: options?.revId ?? null,
        payload: options?.payload,
      }),
    );
  }
}
