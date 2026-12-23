/** Shared real-Git test repository fixture helper (zero git mocking). */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { GitRunner, removeDirRecursive } from "../../src/git-plane/index.js";

const TMP_ROOT = path.resolve(process.cwd(), ".vitest_tmp");

export interface RepoFixture {
  readonly dir: string;
  readonly runner: GitRunner;
  readonly initialSha: string;
  cleanup(): void;
}

export function createTempDir(prefix: string): string {
  fs.mkdirSync(TMP_ROOT, { recursive: true });
  const dir = path.join(TMP_ROOT, `${prefix}-${randomUUID().slice(0, 8)}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Initialize a real local Git repo with auth, billing, contracts, and hidden tests. */
export async function createRealGitRepo(prefix = "repo"): Promise<RepoFixture> {
  const dir = createTempDir(prefix);
  const runner = new GitRunner();

  await runner.run(["init", "-b", "main"], { cwd: dir });
  await runner.run(["config", "user.name", "Test User"], { cwd: dir });
  await runner.run(["config", "user.email", "test@local.invalid"], { cwd: dir });

  const files: Record<string, string> = {
    ".gitignore": "*.log\n",
    "AGENTS.md": "# Repo Rules\n",
    "contracts/api.md": "# API Contract v1\n",
    "src/auth/login.js": "export function login(user) { return Boolean(user); }\n",
    "src/billing/invoice.js": "export function total(a, b) { return a + b; }\n",
    "tests/app.test.mjs": [
      'import assert from "node:assert/strict";',
      'import { login } from "../src/auth/login.js";',
      'import { total } from "../src/billing/invoice.js";',
      'assert.equal(login("alice"), true);',
      "assert.equal(total(2, 3), 5);",
      'console.log("ALL_TESTS_PASSED");',
      "",
    ].join("\n"),
  };

  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, "utf8");
  }

  await runner.run(["add", "-A"], { cwd: dir });
  await runner.run(["commit", "-m", "Initial commit"], { cwd: dir, withIdentity: true });
  const initialSha = await runner.revParse(dir, "HEAD");

  return {
    dir,
    runner,
    initialSha,
    cleanup(): void {
      removeDirRecursive(dir);
    },
  };
}
