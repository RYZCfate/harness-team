import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  MergeGate,
  ScopeGuard,
  WorktreeManager,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "../../src/git-plane/index.js";
import { Database, StateRepository } from "../../src/storage/index.js";
import { ShadowVerifier } from "../../src/verifier/index.js";
import { createRealGitRepo, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const openDbs: Database[] = [];

afterEach(() => {
  while (openDbs.length > 0) {
    openDbs.pop()!.close();
  }
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
});

async function setupMergeEnv(prefix: string) {
  const repo = await createRealGitRepo(prefix);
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

  store.createRun({
    runId: "run-1",
    goal: "Merge test",
    repoRoot: repo.dir,
    sourceBranch,
    sourceHeadSha,
    profileSnapshot: "{}",
  });

  const wtMgr = new WorktreeManager(repo.runner);
  const guard = new ScopeGuard(repo.runner);
  const verifier = new ShadowVerifier(wtMgr);
  const gate = new MergeGate({
    repoRoot: repo.dir,
    store,
    verifier,
    worktrees: wtMgr,
    runner: repo.runner,
  });

  const { worktreePath, branchName } = await wtMgr.createAgentWorktree(repo.dir, {
    agentId: "dev-auth-1",
    integrationSha,
    writeScope: ["src/auth/**"],
    isolationMode: "write_guard",
    hideTests: true,
  });

  store.createAgent({
    agentId: "dev-auth-1",
    runId: "run-1",
    role: "developer",
    slotId: "mock",
    worktreePath,
    branchName,
    lastGreenSha: integrationSha,
    writeScope: ["src/auth/**"],
  });

  return { repo, store, wtMgr, guard, gate, worktreePath, branchName, integrationSha };
}

describe("Serialized MergeGate (--no-ff, CAS ref advance, verification & epoch staleness)", () => {
  it("merges verified changes with --no-ff, records revision, and leaves main untouched", async () => {
    const { repo, store, guard, gate, worktreePath, branchName, integrationSha } =
      await setupMergeEnv("merge-ok");

    fs.writeFileSync(
      path.join(worktreePath, "src/auth/login.js"),
      "export function login(user) { return typeof user === 'string' && user.length > 0; }\n",
      "utf8",
    );
    const { check, newSha } = await guard.commitVerifiedChanges({
      repoRoot: repo.dir,
      wtPath: worktreePath,
      agentId: "dev-auth-1",
      baseSha: integrationSha,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
      commitMessage: "Improve login validation",
    });
    expect(check.ok).toBe(true);
    expect(newSha).not.toBeNull();

    store.createTicket({
      ticketId: "T-1",
      runId: "run-1",
      kind: "feature",
      title: "Harden login",
      objective: "Validate non-empty string",
      moduleId: "auth",
      creatorAgentId: "architect-1",
      assigneeAgentId: "dev-auth-1",
      basedOnRevId: 0,
      basedOnSha: integrationSha,
      contractEpoch: 1,
    });
    store.enqueueMerge({
      runId: "run-1",
      ticketId: "T-1",
      agentId: "dev-auth-1",
      branchName,
      candidateSha: newSha!,
      basedOnRevId: 0,
      contractEpoch: 1,
    });

    const outcome = await gate.processNext("run-1", {
      verificationCommand: [process.execPath, "tests/app.test.mjs"],
    });
    expect(outcome?.status).toBe("merged");
    expect(outcome?.revId).toBe(1);

    const newIntegrationSha = await repo.runner.revParse(repo.dir, "refs/heads/team/integration");
    expect(newIntegrationSha).toBe(outcome?.mergedSha);
    // User's main branch must NEVER be mutated by MergeGate.
    expect(await repo.runner.revParse(repo.dir, "refs/heads/main")).toBe(repo.initialSha);
    // Verify --no-ff created a 2-parent merge commit.
    const parents = await repo.runner.run(["rev-list", "--parents", "-n", "1", newIntegrationSha], {
      cwd: repo.dir,
    });
    expect(parents.stdout.trim().split(/\s+/).length).toBe(3);
  });

  it("rejects stale commit via CAS update-ref and requeues when integration advances concurrently", async () => {
    const { repo, store, wtMgr, guard, gate, worktreePath, branchName, integrationSha } =
      await setupMergeEnv("merge-cas");

    fs.writeFileSync(
      path.join(worktreePath, "src/auth/login.js"),
      "export function login(user) { return Boolean(user) && user !== ''; }\n",
      "utf8",
    );
    const { newSha } = await guard.commitVerifiedChanges({
      repoRoot: repo.dir,
      wtPath: worktreePath,
      agentId: "dev-auth-1",
      baseSha: integrationSha,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
      commitMessage: "Auth change",
    });

    store.createTicket({
      ticketId: "T-CAS",
      runId: "run-1",
      kind: "feature",
      title: "CAS race test",
      objective: "Ensure CAS protects integration ref",
      creatorAgentId: "architect-1",
      assigneeAgentId: "dev-auth-1",
      basedOnRevId: 0,
      basedOnSha: integrationSha,
      contractEpoch: 1,
    });
    const entry = store.enqueueMerge({
      runId: "run-1",
      ticketId: "T-CAS",
      agentId: "dev-auth-1",
      branchName,
      candidateSha: newSha!,
      basedOnRevId: 0,
      contractEpoch: 1,
    });

    let concurrentSha = "";
    const outcome = await gate.processNext("run-1", {
      verificationCommand: [process.execPath, "tests/app.test.mjs"],
      beforeCasHook: async () => {
        // Advance refs/heads/team/integration concurrently before CAS runs.
        const tempWt = await wtMgr.createShadowWorktree(repo.dir, "concurrent-race", integrationSha);
        try {
          fs.writeFileSync(
            path.join(tempWt, "src/billing/invoice.js"),
            "export function total(a, b) { return Number(a) + Number(b); }\n",
            "utf8",
          );
          await repo.runner.run(["add", "src/billing/invoice.js"], { cwd: tempWt });
          await repo.runner.run(["commit", "-m", "Concurrent billing commit"], {
            cwd: tempWt,
            withIdentity: true,
          });
          concurrentSha = await repo.runner.revParse(tempWt, "HEAD");
          await repo.runner.run(
            ["update-ref", "refs/heads/team/integration", concurrentSha, integrationSha],
            { cwd: repo.dir },
          );
        } finally {
          await wtMgr.removeWorktree(repo.dir, tempWt);
        }
      },
    });

    expect(outcome?.status).toBe("cas_conflict");
    expect(await repo.runner.revParse(repo.dir, "refs/heads/team/integration")).toBe(concurrentSha);
    expect(store.getMergeEntry(entry.queueId).status).toBe("queued");
  });

  it("rejects failing verification and marks stale contract epochs without merging", async () => {
    const { repo, store, guard, gate, worktreePath, branchName, integrationSha } =
      await setupMergeEnv("merge-fail-stale");

    // 1. Broken code rejected by Shadow Verifier.
    fs.writeFileSync(
      path.join(worktreePath, "src/auth/login.js"),
      "export function login() { return false; }\n",
      "utf8",
    );
    const { newSha } = await guard.commitVerifiedChanges({
      repoRoot: repo.dir,
      wtPath: worktreePath,
      agentId: "dev-auth-1",
      baseSha: integrationSha,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
      commitMessage: "Broken login",
    });

    store.createTicket({
      ticketId: "T-BAD",
      runId: "run-1",
      kind: "feature",
      title: "Broken change",
      objective: "Should fail test",
      creatorAgentId: "architect-1",
      assigneeAgentId: "dev-auth-1",
      basedOnRevId: 0,
      basedOnSha: integrationSha,
      contractEpoch: 1,
    });
    store.enqueueMerge({
      runId: "run-1",
      ticketId: "T-BAD",
      agentId: "dev-auth-1",
      branchName,
      candidateSha: newSha!,
      basedOnRevId: 0,
      contractEpoch: 1,
    });

    const badOutcome = await gate.processNext("run-1", {
      verificationCommand: [process.execPath, "tests/app.test.mjs"],
    });
    expect(badOutcome?.status).toBe("rejected");
    expect(badOutcome?.reason).toBe("verification_failed");
    expect(store.getTicket("T-BAD").consecutiveFails).toBe(1);
    expect(await repo.runner.revParse(repo.dir, "refs/heads/team/integration")).toBe(integrationSha);

    // 2. Contract epoch bumped -> older queued merge marked stale.
    store.incrementContractEpoch("run-1", "architect-1", "API v2");
    store.enqueueMerge({
      runId: "run-1",
      ticketId: "T-BAD",
      agentId: "dev-auth-1",
      branchName,
      candidateSha: newSha!,
      basedOnRevId: 0,
      contractEpoch: 1,
    });
    const staleOutcome = await gate.processNext("run-1", {
      verificationCommand: [process.execPath, "tests/app.test.mjs"],
    });
    expect(staleOutcome?.status).toBe("stale");
  });
});
