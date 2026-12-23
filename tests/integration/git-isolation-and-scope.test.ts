import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  ScopeGuard,
  WorktreeManager,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "../../src/git-plane/index.js";
import { createRealGitRepo, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];

afterEach(() => {
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
});

describe("Git repo hygiene, write_guard & strict_sparse isolation, and zero-trust ScopeGuard", () => {
  it("writes .ai_team/ only to .git/info/exclude without touching .gitignore or main", async () => {
    const repo = await createRealGitRepo("hygiene");
    fixtures.push(repo);

    const gitignoreBefore = fs.readFileSync(path.join(repo.dir, ".gitignore"), "utf8");
    const excludePath = await ensureRuntimeExcluded(repo.dir, repo.runner);
    // Calling twice is idempotent.
    await ensureRuntimeExcluded(repo.dir, repo.runner);

    const excludeContent = fs.readFileSync(excludePath, "utf8");
    expect(excludeContent.split(/\r?\n/).filter((l) => l.trim() === ".ai_team/")).toHaveLength(1);
    expect(fs.readFileSync(path.join(repo.dir, ".gitignore"), "utf8")).toBe(gitignoreBefore);

    const info = await ensureIntegrationBranch(repo.dir, "team/integration", repo.runner);
    expect(info.sourceBranch).toBe("main");
    expect(info.integrationSha).toBe(repo.initialSha);
    expect(await repo.runner.revParse(repo.dir, "refs/heads/main")).toBe(repo.initialSha);
  });

  it("write_guard mode keeps full source tree visible while hiding tests/ and rolling back out-of-scope writes", async () => {
    const repo = await createRealGitRepo("write-guard");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const wtMgr = new WorktreeManager(repo.runner);
    const { worktreePath } = await wtMgr.createAgentWorktree(repo.dir, {
      agentId: "dev-auth-1",
      integrationSha,
      writeScope: ["src/auth/**"],
      isolationMode: "write_guard",
      hideTests: true,
    });

    // Full source tree is visible for cross-module imports / compilation.
    expect(fs.existsSync(path.join(worktreePath, "src/auth/login.js"))).toBe(true);
    expect(fs.existsSync(path.join(worktreePath, "src/billing/invoice.js"))).toBe(true);
    // Hidden test directory is NOT checked out on disk.
    expect(fs.existsSync(path.join(worktreePath, "tests/app.test.mjs"))).toBe(false);

    // Agent violates write_scope by editing billing + dropping an untracked file outside scope.
    fs.writeFileSync(
      path.join(worktreePath, "src/billing/invoice.js"),
      "export function total() { return 999; } // sk-1234567890abcdefghijklmnop\n",
      "utf8",
    );
    fs.writeFileSync(path.join(worktreePath, "rogue.txt"), "unauthorized", "utf8");

    const guard = new ScopeGuard(repo.runner);
    const res = await guard.auditAndEnforce({
      repoRoot: repo.dir,
      wtPath: worktreePath,
      agentId: "dev-auth-1",
      baseSha: integrationSha,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
      frozenPaths: ["contracts/**"],
    });

    expect(res.ok).toBe(false);
    expect(res.outOfScope).toContain("src/billing/invoice.js");
    expect(res.outOfScope).toContain("rogue.txt");
    expect(res.snapshotPath).not.toBeNull();
    expect(res.resetToSha).toBe(integrationSha);

    // Snapshot exists and leaked secret was redacted.
    const snapText = fs.readFileSync(res.snapshotPath!, "utf8");
    expect(snapText).not.toContain("sk-1234567890");
    expect(snapText).toContain("[REDACTED_SECRET]");

    // Worktree was physically rolled back and untracked rogue file removed.
    expect(fs.existsSync(path.join(worktreePath, "rogue.txt"))).toBe(false);
    expect(fs.readFileSync(path.join(worktreePath, "src/billing/invoice.js"), "utf8")).toContain(
      "return a + b",
    );
  });

  it("strict_sparse mode physically hides sibling modules and tests on disk", async () => {
    const repo = await createRealGitRepo("strict-sparse");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const wtMgr = new WorktreeManager(repo.runner);
    const { worktreePath } = await wtMgr.createAgentWorktree(repo.dir, {
      agentId: "dev-auth-strict",
      integrationSha,
      writeScope: ["src/auth/**"],
      contractPaths: ["contracts/api.md"],
      isolationMode: "strict_sparse",
    });

    expect(fs.existsSync(path.join(worktreePath, "src/auth/login.js"))).toBe(true);
    expect(fs.existsSync(path.join(worktreePath, "contracts/api.md"))).toBe(true);
    expect(fs.existsSync(path.join(worktreePath, "AGENTS.md"))).toBe(true);
    expect(fs.existsSync(path.join(worktreePath, "src/billing/invoice.js"))).toBe(false);
    expect(fs.existsSync(path.join(worktreePath, "tests/app.test.mjs"))).toBe(false);
  });
});
