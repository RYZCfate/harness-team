import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { VerificationError } from "../../src/domain/index.js";
import {
  CrashRecovery,
  WorktreeManager,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "../../src/git-plane/index.js";
import { Database, RuntimeLock, StateRepository } from "../../src/storage/index.js";
import { ShadowVerifier } from "../../src/verifier/index.js";
import { createRealGitRepo, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const openDbs: Database[] = [];
const activeLocks: RuntimeLock[] = [];

afterEach(() => {
  while (activeLocks.length > 0) {
    activeLocks.pop()!.release();
  }
  while (openDbs.length > 0) {
    openDbs.pop()!.close();
  }
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
});

describe("ShadowVerifier, Bug Freshness Gate, and 6-step CrashRecovery", () => {
  it("runs hidden full tests for an isolated agent, redacts secrets, cleans shadow, and handles missing exe", async () => {
    const repo = await createRealGitRepo("shadow-verify");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const wtMgr = new WorktreeManager(repo.runner);
    const verifier = new ShadowVerifier(wtMgr);

    const { worktreePath } = await wtMgr.createAgentWorktree(repo.dir, {
      agentId: "dev-auth-1",
      integrationSha,
      writeScope: ["src/auth/**"],
      isolationMode: "write_guard",
      hideTests: true,
    });
    // Agent cannot see tests/ locally.
    expect(fs.existsSync(path.join(worktreePath, "tests/app.test.mjs"))).toBe(false);

    // Agent makes an uncommitted valid edit; ShadowVerifier projects it onto full hidden tree.
    fs.writeFileSync(
      path.join(worktreePath, "src/auth/login.js"),
      'export function login(user) { console.log("token=sk-1234567890abcdefghijklmnop"); return Boolean(user); }\n',
      "utf8",
    );

    const okRes = await verifier.verifyAgentChanges(repo.dir, {
      integrationSha,
      integrationRevId: 1,
      agentWtPath: worktreePath,
      agentBaseSha: integrationSha,
      command: [process.execPath, "tests/app.test.mjs"],
    });
    expect(okRes.passed).toBe(true);
    expect(okRes.logTail).toContain("ALL_TESTS_PASSED");
    expect(okRes.logTail).not.toContain("sk-1234567890");
    expect(okRes.logTail).toContain("[REDACTED_SECRET]");

    // Shadow directory must be cleaned up automatically.
    const shadowDir = path.join(repo.dir, ".ai_team", "shadow");
    const leftover = fs.existsSync(shadowDir) ? fs.readdirSync(shadowDir) : [];
    expect(leftover).toEqual([]);

    // Failure case: non-existent executable throws VerificationError.
    await expect(
      verifier.verifyInDirectory(repo.dir, ["nonexistent_bin_xyz_99999"], {
        testedAgainstRev: 1,
        testedAgainstSha: integrationSha,
      }),
    ).rejects.toThrow(VerificationError);
  });

  it("Bug Freshness Gate reproduces live bugs and auto-closes stale bugs fixed on latest integration", async () => {
    const repo = await createRealGitRepo("bug-freshness");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const wtMgr = new WorktreeManager(repo.runner);
    const verifier = new ShadowVerifier(wtMgr);

    // Live bug: repro asserts total(2, 3) === 6 (fails on current code -> Reproduced).
    const liveRes = await verifier.checkBugFreshness(repo.dir, {
      latestIntegrationSha: integrationSha,
      latestRevId: 1,
      reproCommand: [
        process.execPath,
        "-e",
        'import("./src/billing/invoice.js").then(m => { if (m.total(2, 3) !== 6) process.exit(1); })',
      ],
    });
    expect(liveRes.stillReproduces).toBe(true);
    expect(liveRes.resolution).toBe("Reproduced");

    // Stale bug: repro asserts total(2, 3) === 5 (passes on latest integration -> Auto_Closed_Stale).
    const staleRes = await verifier.checkBugFreshness(repo.dir, {
      latestIntegrationSha: integrationSha,
      latestRevId: 2,
      reproCommand: [
        process.execPath,
        "-e",
        'import("./src/billing/invoice.js").then(m => { if (m.total(2, 3) !== 5) process.exit(1); })',
      ],
    });
    expect(staleRes.stillReproduces).toBe(false);
    expect(staleRes.resolution).toBe("Auto_Closed_Stale");
  });

  it("CrashRecovery reconciles residual shadows, orphan worktrees, in-flight merges, and dirty active agents", async () => {
    const repo = await createRealGitRepo("crash-recovery");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const db = new Database(path.join(repo.dir, ".ai_team", "state.db"));
    db.connect();
    openDbs.push(db);
    const store = new StateRepository(db);
    const lock = new RuntimeLock(path.join(repo.dir, ".ai_team", "runtime.lock"));
    activeLocks.push(lock);

    store.createRun({
      runId: "run-crash",
      goal: "Crash test",
      repoRoot: repo.dir,
      sourceBranch,
      sourceHeadSha,
      profileSnapshot: "{}",
    });

    const wtMgr = new WorktreeManager(repo.runner);
    // 1. Residual shadow worktree + orphan agent worktree not in DB.
    const residualShadow = await wtMgr.createShadowWorktree(
      repo.dir,
      "stale-shadow-1",
      integrationSha,
    );
    const { worktreePath: orphanWt } = await wtMgr.createAgentWorktree(repo.dir, {
      agentId: "orphan-ghost",
      integrationSha,
      writeScope: ["src/billing/**"],
    });

    // 2. Known agent stuck in Working state with activeRunToken + dirty uncommitted file.
    const { worktreePath: devWt, branchName: devBranch } = await wtMgr.createAgentWorktree(
      repo.dir,
      {
        agentId: "dev-auth-1",
        integrationSha,
        writeScope: ["src/auth/**"],
      },
    );
    store.createAgent({
      agentId: "dev-auth-1",
      runId: "run-crash",
      role: "developer",
      slotId: "mock",
      worktreePath: devWt,
      branchName: devBranch,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
    });
    store.setAgentTurnState("dev-auth-1", { state: "Working", activeRunToken: "crashed-turn-tok" });
    fs.writeFileSync(path.join(devWt, "src/auth/login.js"), "// dirty half-edit\n", "utf8");

    // 3. In-flight merge NOT yet merged in Git -> should be requeued.
    store.createTicket({
      ticketId: "T-INFLIGHT",
      runId: "run-crash",
      kind: "feature",
      title: "Unfinished merge",
      objective: "Requeue on crash",
      creatorAgentId: "architect-1",
      assigneeAgentId: "dev-auth-1",
      basedOnRevId: 0,
      basedOnSha: integrationSha,
      contractEpoch: 1,
    });
    const mq = store.enqueueMerge({
      runId: "run-crash",
      ticketId: "T-INFLIGHT",
      agentId: "dev-auth-1",
      branchName: devBranch,
      candidateSha: "f".repeat(40), // not an ancestor of team/integration
      basedOnRevId: 0,
      contractEpoch: 1,
    });
    store.claimNextMerge("run-crash"); // moves status to 'verifying'

    const recovery = new CrashRecovery({
      repoRoot: repo.dir,
      store,
      lock,
      worktrees: wtMgr,
      runner: repo.runner,
    });
    const report = await recovery.reconcile("run-crash");

    expect(lock.isLocked).toBe(true);
    expect(fs.existsSync(residualShadow)).toBe(false);
    expect(fs.existsSync(orphanWt)).toBe(false);
    expect(report.cleanedShadows.length).toBeGreaterThanOrEqual(1);
    expect(report.cleanedOrphans.length).toBeGreaterThanOrEqual(1);
    expect(report.requeuedMergeIds).toEqual([mq.queueId]);
    expect(store.getMergeEntry(mq.queueId).status).toBe("queued");

    expect(report.recoveredAgentIds).toEqual(["dev-auth-1"]);
    expect(report.snapshotPaths.length).toBe(1);
    expect(fs.existsSync(report.snapshotPaths[0]!)).toBe(true);

    const recoveredAgent = store.getAgent("dev-auth-1");
    expect(recoveredAgent.state).toBe("Idle");
    expect(recoveredAgent.activeRunToken).toBeNull();
    // Dirty edit was rolled back to lastGreenSha.
    expect(fs.readFileSync(path.join(devWt, "src/auth/login.js"), "utf8")).toContain(
      "return Boolean(user)",
    );

    // Step 6 appended RecoveryCompleted event.
    const events = store.listEvents("run-crash");
    expect(events.some((e) => e.eventType === "RecoveryCompleted")).toBe(true);
  });
});
