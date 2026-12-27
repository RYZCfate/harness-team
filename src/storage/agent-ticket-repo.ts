/** Agent and Ticket repository operations with optimistic locking and event logging. */

import type { DatabaseSync } from "node:sqlite";

import {
  redactText,
  type AgentRecord,
  type AgentRole,
  type AgentState,
  type TicketKind,
  type TicketRecord,
  type TicketState,
} from "../domain/index.js";
import { CoreRepository } from "./core-repo.js";
import { rowToAgent, rowToTicket, utcNowIso } from "./mappers.js";

export interface CreateAgentInput {
  agentId: string;
  runId: string;
  role: AgentRole;
  slotId: string;
  moduleId?: string | null;
  state?: AgentState;
  worktreePath?: string | null;
  branchName?: string | null;
  currentRevId?: number;
  lastGreenSha?: string | null;
  writeScope?: readonly string[];
  readContracts?: readonly string[];
  actor?: string;
}

export interface UpdateAgentWorkspaceInput {
  worktreePath: string;
  branchName: string;
  currentRevId: number;
  lastGreenSha: string;
  expectedVersion?: number;
  actor?: string;
}

export interface SetAgentTurnStateInput {
  state: AgentState;
  activeRunToken: string | null;
  expectedVersion?: number;
  actor?: string;
}

export interface CreateTicketInput {
  ticketId: string;
  runId: string;
  kind: TicketKind;
  title: string;
  objective: string;
  creatorAgentId: string;
  assigneeAgentId: string;
  basedOnRevId: number;
  basedOnSha: string;
  contractEpoch: number;
  moduleId?: string | null;
  state?: TicketState;
  reproCommand?: string | null;
  actor?: string;
}

export interface UpdateTicketStateInput {
  state: TicketState;
  candidateSha?: string | null;
  failureLog?: string | null;
  incrementFails?: boolean;
  resetFails?: boolean;
  expectedVersion?: number;
  actor?: string;
}

export class AgentTicketRepository extends CoreRepository {
  createAgent(input: CreateAgentInput): AgentRecord {
    const now = utcNowIso();
    const state = input.state ?? "Idle";
    const currentRevId = input.currentRevId ?? 0;
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `INSERT INTO agents (
            agent_id, run_id, role, module_id, slot_id, state,
            worktree_path, branch_name, current_rev_id, last_green_sha,
            write_scope_json, read_contracts_json, version, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .run(
          input.agentId,
          input.runId,
          input.role,
          input.moduleId ?? null,
          input.slotId,
          state,
          input.worktreePath ?? null,
          input.branchName ?? null,
          currentRevId,
          input.lastGreenSha ?? null,
          JSON.stringify([...(input.writeScope ?? [])]),
          JSON.stringify([...(input.readContracts ?? [])]),
          now,
        );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "AgentCreated",
        actor: input.actor ?? "system",
        agentId: input.agentId,
        revId: currentRevId,
        payload: { role: input.role, module_id: input.moduleId ?? null, slot_id: input.slotId },
        createdAt: now,
      });
    });
    return this.getAgent(input.agentId);
  }

  protected getAgentInTx(conn: DatabaseSync, agentId: string): AgentRecord {
    return this.queryOneOrThrow(
      "SELECT * FROM agents WHERE agent_id = ?",
      [agentId],
      rowToAgent,
      `Agent not found: ${agentId}`,
      conn,
    );
  }

  protected getTicketInTx(conn: DatabaseSync, ticketId: string): TicketRecord {
    return this.queryOneOrThrow(
      "SELECT * FROM tickets WHERE ticket_id = ?",
      [ticketId],
      rowToTicket,
      `Ticket not found: ${ticketId}`,
      conn,
    );
  }

  getAgent(agentId: string): AgentRecord {
    return this.queryOneOrThrow(
      "SELECT * FROM agents WHERE agent_id = ?",
      [agentId],
      rowToAgent,
      `Agent not found: ${agentId}`,
    );
  }

  listAgents(runId: string): AgentRecord[] {
    return this.queryAll(
      "SELECT * FROM agents WHERE run_id = ? ORDER BY agent_id ASC",
      [runId],
      rowToAgent,
    );
  }

  listAgentsWithActiveTurn(runId: string): AgentRecord[] {
    return this.queryAll(
      `SELECT * FROM agents
       WHERE run_id = ? AND active_run_token IS NOT NULL
       ORDER BY agent_id ASC`,
      [runId],
      rowToAgent,
    );
  }

  updateAgentWorkspace(agentId: string, input: UpdateAgentWorkspaceInput): AgentRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const agent = this.getAgentInTx(conn, agentId);
      this.runVersionedUpdate(
        conn,
        `UPDATE agents
         SET worktree_path = ?, branch_name = ?, current_rev_id = ?,
             last_green_sha = ?, version = version + 1, updated_at = ?
         WHERE agent_id = ?`,
        [input.worktreePath, input.branchName, input.currentRevId, input.lastGreenSha, now, agentId],
        input.expectedVersion,
        `Agent version conflict: ${agentId}`,
      );
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentWorkspaceUpdated",
        actor: input.actor ?? "system",
        agentId,
        revId: input.currentRevId,
        payload: { branch_name: input.branchName, last_green_sha: input.lastGreenSha },
        createdAt: now,
      });
    });
    return this.getAgent(agentId);
  }

  setAgentTurnState(agentId: string, input: SetAgentTurnStateInput): AgentRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const agent = this.getAgentInTx(conn, agentId);
      this.runVersionedUpdate(
        conn,
        `UPDATE agents
         SET state = ?, active_run_token = ?, version = version + 1, updated_at = ?
         WHERE agent_id = ?`,
        [input.state, input.activeRunToken, now, agentId],
        input.expectedVersion,
        `Agent version conflict: ${agentId}`,
      );
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentStateChanged",
        actor: input.actor ?? "system",
        agentId,
        payload: { state: input.state, has_active_turn: input.activeRunToken !== null },
        createdAt: now,
      });
    });
    return this.getAgent(agentId);
  }

  updateAgentNativeSessionId(
    agentId: string,
    nativeSessionId: string,
    actor = "scheduler",
  ): AgentRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const agent = this.getAgentInTx(conn, agentId);
      conn
        .prepare(
          `UPDATE agents
           SET native_session_id = ?, version = version + 1, updated_at = ?
           WHERE agent_id = ?`,
        )
        .run(nativeSessionId, now, agentId);
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentSessionBound",
        actor,
        agentId,
        payload: { native_session_id: nativeSessionId },
        createdAt: now,
      });
    });
    return this.getAgent(agentId);
  }

  createTicket(input: CreateTicketInput): TicketRecord {
    const now = utcNowIso();
    const state = input.state ?? "Open";
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `INSERT INTO tickets (
            ticket_id, run_id, kind, title, objective, module_id,
            creator_agent_id, assignee_agent_id, state,
            based_on_rev_id, based_on_sha, contract_epoch, repro_command,
            consecutive_fails, last_failure_log, human_guidance,
            candidate_sha, version, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', '', NULL, 0, ?, ?)`,
        )
        .run(
          input.ticketId,
          input.runId,
          input.kind,
          input.title,
          input.objective,
          input.moduleId ?? null,
          input.creatorAgentId,
          input.assigneeAgentId,
          state,
          input.basedOnRevId,
          input.basedOnSha,
          input.contractEpoch,
          input.reproCommand ?? null,
          now,
          now,
        );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "TicketCreated",
        actor: input.actor ?? "system",
        agentId: input.assigneeAgentId,
        revId: input.basedOnRevId,
        payload: { ticket_id: input.ticketId, kind: input.kind, state },
        createdAt: now,
      });
    });
    return this.getTicket(input.ticketId);
  }

  getTicket(ticketId: string): TicketRecord {
    return this.queryOneOrThrow(
      "SELECT * FROM tickets WHERE ticket_id = ?",
      [ticketId],
      rowToTicket,
      `Ticket not found: ${ticketId}`,
    );
  }

  listTickets(runId: string, assigneeAgentId?: string): TicketRecord[] {
    return assigneeAgentId !== undefined
      ? this.queryAll(
          `SELECT * FROM tickets
           WHERE run_id = ? AND assignee_agent_id = ?
           ORDER BY created_at ASC`,
          [runId, assigneeAgentId],
          rowToTicket,
        )
      : this.queryAll(
          "SELECT * FROM tickets WHERE run_id = ? ORDER BY created_at ASC",
          [runId],
          rowToTicket,
        );
  }

  updateTicketState(ticketId: string, input: UpdateTicketStateInput): TicketRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const ticket = this.getTicketInTx(conn, ticketId);
      const newFails = input.resetFails
        ? 0
        : ticket.consecutiveFails + (input.incrementFails ? 1 : 0);
      const safeLog =
        input.failureLog !== undefined && input.failureLog !== null
          ? redactText(input.failureLog)
          : ticket.lastFailureLog;
      const newSha = input.candidateSha !== undefined ? input.candidateSha : ticket.candidateSha;
      this.runVersionedUpdate(
        conn,
        `UPDATE tickets
         SET state = ?, candidate_sha = ?, consecutive_fails = ?,
             last_failure_log = ?, version = version + 1, updated_at = ?
         WHERE ticket_id = ?`,
        [input.state, newSha, newFails, safeLog, now, ticketId],
        input.expectedVersion,
        `Ticket version conflict: ${ticketId}`,
      );
      this.appendEventInTx(conn, {
        runId: ticket.runId,
        eventType: "TicketStateChanged",
        actor: input.actor ?? "system",
        agentId: ticket.assigneeAgentId,
        payload: { ticket_id: ticketId, state: input.state, consecutive_fails: newFails },
        createdAt: now,
      });
    });
    return this.getTicket(ticketId);
  }

  updateTicketHumanGuidance(
    ticketId: string,
    humanGuidance: string,
    state: TicketState,
    resetFails = false,
    actor = "human",
  ): TicketRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const ticket = this.getTicketInTx(conn, ticketId);
      const newFails = resetFails ? 0 : ticket.consecutiveFails;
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
}
