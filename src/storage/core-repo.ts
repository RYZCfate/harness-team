/** Core repository operations for runs, revisions, modules, and event_log. */

import type { DatabaseSync } from "node:sqlite";

import {
  ActiveRunConflictError,
  RecordNotFoundError,
  StorageError,
  redactText,
  type EventRecord,
  type ModuleRecord,
  type RevisionRecord,
  type RunRecord,
  type RunStatus,
} from "../domain/index.js";
import type { Database } from "./database.js";
import {
  rowToEvent,
  rowToModule,
  rowToRevision,
  rowToRun,
  utcNowIso,
  type SqlRow,
} from "./mappers.js";

export interface AppendEventInput {
  runId: string;
  eventType: string;
  actor: string;
  agentId?: string | null;
  revId?: number | null;
  payload?: Record<string, unknown>;
  createdAt?: string;
}

export interface CreateRunInput {
  runId: string;
  goal: string;
  repoRoot: string;
  sourceBranch: string;
  sourceHeadSha: string;
  profileSnapshot: string;
  integrationBranch?: string;
  status?: RunStatus;
  actor?: string;
}

export interface AppendRevisionInput {
  runId: string;
  gitSha: string;
  parentSha: string | null;
  contractEpoch: number;
  summary: string;
  rationale?: string;
  sourceTicketId?: string | null;
  sourceAgentId?: string | null;
  moduleId?: string | null;
  fixedBugIds?: readonly string[];
  filesChanged?: readonly string[];
  diffStat?: string;
  actor?: string;
}

export interface UpsertModuleInput {
  runId: string;
  moduleId: string;
  name: string;
  writeScope: readonly string[];
  contractPaths: readonly string[];
  dependsOn?: readonly string[];
  actor?: string;
}

export class CoreRepository {
  readonly db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  protected appendEventInTx(conn: DatabaseSync, input: AppendEventInput): number {
    const ts = input.createdAt ?? utcNowIso();
    const safePayload = redactText(JSON.stringify(input.payload ?? {}));
    const result = conn
      .prepare(
        `INSERT INTO event_log (
          run_id, event_type, actor, agent_id, rev_id, payload_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.runId,
        input.eventType,
        input.actor,
        input.agentId ?? null,
        input.revId ?? null,
        safePayload,
        ts,
      );
    return Number(result.lastInsertRowid);
  }

  createRun(input: CreateRunInput): RunRecord {
    const now = utcNowIso();
    const integrationBranch = input.integrationBranch ?? "team/integration";
    const status = input.status ?? "bootstrapping";
    const actor = input.actor ?? "system";
    const safeSnapshot = redactText(input.profileSnapshot);
    try {
      this.db.immediateTransaction((conn) => {
        conn
          .prepare(
            `INSERT INTO runs (
              run_id, goal, repo_root, source_branch, source_head_sha,
              integration_branch, status, contract_epoch, profile_snapshot,
              total_cost_usd, total_tokens, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 0.0, 0, ?, ?)`,
          )
          .run(
            input.runId,
            input.goal,
            input.repoRoot,
            input.sourceBranch,
            input.sourceHeadSha,
            integrationBranch,
            status,
            safeSnapshot,
            now,
            now,
          );
        this.appendEventInTx(conn, {
          runId: input.runId,
          eventType: "RunCreated",
          actor,
          payload: { goal: input.goal, source_branch: input.sourceBranch, status },
          createdAt: now,
        });
      });
    } catch (err) {
      const msg = String(err);
      if (msg.includes("idx_single_active_run") || msg.includes("UNIQUE constraint failed: runs.repo_root")) {
        throw new ActiveRunConflictError(`An active run already exists for repo: ${input.repoRoot}`);
      }
      throw new StorageError(msg);
    }
    return this.getRun(input.runId);
  }

  getRun(runId: string): RunRecord {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM runs WHERE run_id = ?")
      .get(runId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Run not found: ${runId}`);
    }
    return rowToRun(row);
  }

  findActiveRun(repoRoot: string): RunRecord | null {
    const row = this.db
      .requireConn()
      .prepare(
        `SELECT * FROM runs
         WHERE repo_root = ?
           AND status IN ('bootstrapping','awaiting_plan','running','paused','awaiting_delivery')
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(repoRoot) as SqlRow | undefined;
    return row ? rowToRun(row) : null;
  }

  updateRunStatus(runId: string, status: RunStatus, actor = "system"): RunRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare("UPDATE runs SET status = ?, updated_at = ? WHERE run_id = ?")
        .run(status, now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      this.appendEventInTx(conn, {
        runId,
        eventType: "RunStatusChanged",
        actor,
        payload: { status },
        createdAt: now,
      });
    });
    return this.getRun(runId);
  }

  incrementContractEpoch(runId: string, actor = "system", reason = ""): RunRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare(
          "UPDATE runs SET contract_epoch = contract_epoch + 1, updated_at = ? WHERE run_id = ?",
        )
        .run(now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      const row = conn
        .prepare("SELECT contract_epoch FROM runs WHERE run_id = ?")
        .get(runId) as SqlRow | undefined;
      const newEpoch = Number(row?.contract_epoch ?? 1);
      this.appendEventInTx(conn, {
        runId,
        eventType: "ContractEpochIncremented",
        actor,
        payload: { contract_epoch: newEpoch, reason },
        createdAt: now,
      });
    });
    return this.getRun(runId);
  }

  appendRevision(input: AppendRevisionInput): RevisionRecord {
    const now = utcNowIso();
    const revId = this.db.immediateTransaction((conn) => {
      const res = conn
        .prepare(
          `INSERT INTO revisions (
            run_id, git_sha, parent_sha, contract_epoch, source_ticket_id,
            source_agent_id, module_id, summary, rationale,
            fixed_bug_ids_json, files_changed_json, diff_stat, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.runId,
          input.gitSha,
          input.parentSha,
          input.contractEpoch,
          input.sourceTicketId ?? null,
          input.sourceAgentId ?? null,
          input.moduleId ?? null,
          input.summary,
          input.rationale ?? "",
          JSON.stringify([...(input.fixedBugIds ?? [])]),
          JSON.stringify([...(input.filesChanged ?? [])]),
          input.diffStat ?? "",
          now,
        );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "RevisionRecorded",
        actor: input.actor ?? "system",
        agentId: input.sourceAgentId ?? null,
        revId: id,
        payload: { git_sha: input.gitSha, summary: input.summary, module_id: input.moduleId ?? null },
        createdAt: now,
      });
      return id;
    });
    return this.getRevision(revId);
  }

  getRevision(revId: number): RevisionRecord {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM revisions WHERE rev_id = ?")
      .get(revId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Revision not found: ${revId}`);
    }
    return rowToRevision(row);
  }

  getLatestRevision(runId: string): RevisionRecord | null {
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM revisions WHERE run_id = ? ORDER BY rev_id DESC LIMIT 1")
      .get(runId) as SqlRow | undefined;
    return row ? rowToRevision(row) : null;
  }

  listRevisions(runId: string): RevisionRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM revisions WHERE run_id = ? ORDER BY rev_id ASC")
      .all(runId) as SqlRow[];
    return rows.map(rowToRevision);
  }

  upsertModule(input: UpsertModuleInput): ModuleRecord {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn
        .prepare(
          `INSERT INTO modules (
            module_id, run_id, name, write_scope_json, contract_paths_json, depends_on_json
          ) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(run_id, module_id) DO UPDATE SET
            name = excluded.name,
            write_scope_json = excluded.write_scope_json,
            contract_paths_json = excluded.contract_paths_json,
            depends_on_json = excluded.depends_on_json`,
        )
        .run(
          input.moduleId,
          input.runId,
          input.name,
          JSON.stringify([...input.writeScope]),
          JSON.stringify([...input.contractPaths]),
          JSON.stringify([...(input.dependsOn ?? [])]),
        );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "ModuleUpserted",
        actor: input.actor ?? "system",
        payload: { module_id: input.moduleId, name: input.name },
        createdAt: now,
      });
    });
    const row = this.db
      .requireConn()
      .prepare("SELECT * FROM modules WHERE run_id = ? AND module_id = ?")
      .get(input.runId, input.moduleId) as SqlRow | undefined;
    if (!row) {
      throw new RecordNotFoundError(`Module not found: ${input.moduleId}`);
    }
    return rowToModule(row);
  }

  listModules(runId: string): ModuleRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM modules WHERE run_id = ? ORDER BY module_id ASC")
      .all(runId) as SqlRow[];
    return rows.map(rowToModule);
  }

  listEvents(runId: string, afterSeq = 0): EventRecord[] {
    const rows = this.db
      .requireConn()
      .prepare("SELECT * FROM event_log WHERE run_id = ? AND seq > ? ORDER BY seq ASC")
      .all(runId, afterSeq) as SqlRow[];
    return rows.map(rowToEvent);
  }
}
