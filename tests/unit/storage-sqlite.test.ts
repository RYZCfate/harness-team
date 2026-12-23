import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  ActiveRunConflictError,
  InstanceLockError,
  OptimisticLockError,
} from "../../src/domain/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { Database, RuntimeLock, StateRepository } from "../../src/storage/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

const dirsToClean: string[] = [];

afterEach(() => {
  while (dirsToClean.length > 0) {
    const dir = dirsToClean.pop()!;
    removeDirRecursive(dir);
  }
});

describe("SQLite WAL database, BEGIN IMMEDIATE atomicity & RuntimeLock", () => {
  it("enforces WAL, foreign_keys=ON, busy_timeout=5000 and rolls back failed transactions", () => {
    const dir = createTempDir("storage-wal");
    dirsToClean.push(dir);
    const db = new Database(path.join(dir, "state.db"));
    db.connect();

    try {
      expect(db.getPragma("journal_mode").toLowerCase()).toBe("wal");
      expect(db.getPragma("foreign_keys")).toBe("1");
      expect(db.getPragma("busy_timeout")).toBe("5000");

      const repo = new StateRepository(db);
      repo.createRun({
        runId: "run-1",
        goal: "Test atomicity",
        repoRoot: dir,
        sourceBranch: "main",
        sourceHeadSha: "a".repeat(40),
        profileSnapshot: "{}",
      });

      // Inject FK violation inside BEGIN IMMEDIATE after an event_log insert -> must roll back both.
      expect(() => {
        db.immediateTransaction((conn) => {
          conn
            .prepare(
              `INSERT INTO event_log (run_id, event_type, actor, payload_json, created_at)
               VALUES (?, 'ShouldRollback', 'test', '{}', '2026-01-01T00:00:00Z')`,
            )
            .run("run-1");
          conn
            .prepare(
              `INSERT INTO agents (
                agent_id, run_id, role, slot_id, state, updated_at
              ) VALUES ('bad-agent', 'missing-run-fk', 'developer', 'mock', 'Idle', '2026-01-01T00:00:00Z')`,
            )
            .run();
        });
      }).toThrow();

      const events = repo.listEvents("run-1");
      expect(events.map((e) => e.eventType)).toEqual(["RunCreated"]);
    } finally {
      db.close();
    }
  });

  it("enforces RuntimeLock exclusivity and reclaims stale dead-PID locks", () => {
    const dir = createTempDir("storage-lock");
    dirsToClean.push(dir);
    const lockPath = path.join(dir, ".ai_team", "runtime.lock");

    const lockA = new RuntimeLock(lockPath);
    const lockB = new RuntimeLock(lockPath);

    lockA.acquire();
    expect(lockA.isLocked).toBe(true);
    expect(() => lockB.acquire()).toThrow(InstanceLockError);

    lockA.release();
    expect(lockA.isLocked).toBe(false);

    // Simulate a crashed process leaving a dead PID lock file.
    fs.mkdirSync(path.dirname(lockPath), { recursive: true });
    fs.writeFileSync(
      lockPath,
      JSON.stringify({ pid: 999999, token: "dead-token", acquiredAt: "2020-01-01T00:00:00Z" }),
      "utf8",
    );

    lockB.acquire();
    expect(lockB.isLocked).toBe(true);
    lockB.release();
  });

  it("enforces single active run, optimistic version lock, and serialized merge claim", () => {
    const dir = createTempDir("storage-repo");
    dirsToClean.push(dir);
    const db = new Database(path.join(dir, "state.db"));
    db.connect();

    try {
      const repo = new StateRepository(db);
      repo.createRun({
        runId: "run-1",
        goal: "Build feature",
        repoRoot: dir,
        sourceBranch: "main",
        sourceHeadSha: "a".repeat(40),
        profileSnapshot: "{}",
      });

      // Second active run on same repo must fail with ActiveRunConflictError.
      expect(() =>
        repo.createRun({
          runId: "run-2",
          goal: "Duplicate",
          repoRoot: dir,
          sourceBranch: "main",
          sourceHeadSha: "a".repeat(40),
          profileSnapshot: "{}",
        }),
      ).toThrow(ActiveRunConflictError);

      const agent = repo.createAgent({
        agentId: "dev-auth-1",
        runId: "run-1",
        role: "developer",
        slotId: "mock",
        writeScope: ["src/auth/**"],
      });
      const updated = repo.setAgentTurnState(agent.agentId, {
        state: "Working",
        activeRunToken: "tok-1",
        expectedVersion: 0,
      });
      expect(updated.version).toBe(1);

      // Stale expectedVersion=0 must throw OptimisticLockError.
      expect(() =>
        repo.setAgentTurnState(agent.agentId, {
          state: "Idle",
          activeRunToken: null,
          expectedVersion: 0,
        }),
      ).toThrow(OptimisticLockError);

      const t1 = repo.createTicket({
        ticketId: "T-1",
        runId: "run-1",
        kind: "feature",
        title: "Low prio",
        objective: "obj1",
        creatorAgentId: "architect-1",
        assigneeAgentId: "dev-auth-1",
        basedOnRevId: 0,
        basedOnSha: "a".repeat(40),
        contractEpoch: 1,
      });
      const t2 = repo.createTicket({
        ticketId: "T-2",
        runId: "run-1",
        kind: "bug",
        title: "High prio",
        objective: "obj2",
        creatorAgentId: "qa-1",
        assigneeAgentId: "dev-auth-1",
        basedOnRevId: 0,
        basedOnSha: "a".repeat(40),
        contractEpoch: 1,
      });

      repo.enqueueMerge({
        runId: "run-1",
        ticketId: t1.ticketId,
        agentId: "dev-auth-1",
        branchName: "team/agent-dev-auth-1",
        candidateSha: "b".repeat(40),
        basedOnRevId: 0,
        contractEpoch: 1,
        priority: 0,
      });
      repo.enqueueMerge({
        runId: "run-1",
        ticketId: t2.ticketId,
        agentId: "dev-auth-1",
        branchName: "team/agent-dev-auth-1",
        candidateSha: "c".repeat(40),
        basedOnRevId: 0,
        contractEpoch: 1,
        priority: 10,
      });

      const claimed = repo.claimNextMerge("run-1");
      expect(claimed?.ticketId).toBe("T-2");
      expect(claimed?.status).toBe("verifying");

      // Serialized lock: second claim while one is in-flight returns null.
      expect(repo.claimNextMerge("run-1")).toBeNull();

      const rev = repo.completeMergeSuccess({
        queueId: claimed!.queueId,
        mergedSha: "d".repeat(40),
        parentSha: "a".repeat(40),
        summary: "Fixed bug",
        filesChanged: ["src/auth/login.js"],
      });
      expect(rev.revId).toBe(1);
      expect(repo.getTicket("T-2").state).toBe("Merged");
      expect(repo.getMergeEntry(claimed!.queueId).status).toBe("merged");
    } finally {
      db.close();
    }
  });
});
