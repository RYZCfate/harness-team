/** Repository hygiene helpers: `.git/info/exclude` and integration branch initialization. */

import fs from "node:fs";
import path from "node:path";

import { GitRunner } from "./runner.js";

export const RUNTIME_DIR_NAME = ".ai_team";
export const EXCLUDE_ENTRY = ".ai_team/";

/** Idempotently append `.ai_team/` to `<git-common-dir>/info/exclude` (never `.gitignore`). */
export async function ensureRuntimeExcluded(
  repoRoot: string,
  runner: GitRunner = new GitRunner(),
): Promise<string> {
  const res = await runner.run(["rev-parse", "--git-common-dir"], { cwd: repoRoot });
  const rawGitDir = res.stdout.trim();
  const gitDir = path.isAbsolute(rawGitDir) ? rawGitDir : path.resolve(repoRoot, rawGitDir);
  const excludePath = path.join(gitDir, "info", "exclude");

  fs.mkdirSync(path.dirname(excludePath), { recursive: true });
  const existing = fs.existsSync(excludePath) ? fs.readFileSync(excludePath, "utf8") : "";
  const lines = existing.split(/\r?\n/).map((line) => line.trim());
  if (!lines.includes(EXCLUDE_ENTRY) && !lines.includes(RUNTIME_DIR_NAME)) {
    const prefix = !existing || existing.endsWith("\n") ? "" : "\n";
    fs.appendFileSync(excludePath, `${prefix}${EXCLUDE_ENTRY}\n`, "utf8");
  }
  return excludePath;
}

export interface IntegrationBranchInfo {
  readonly sourceBranch: string;
  readonly sourceHeadSha: string;
  readonly integrationSha: string;
}

/** Ensure `team/integration` exists from current HEAD without modifying user's main branch. */
export async function ensureIntegrationBranch(
  repoRoot: string,
  integrationBranch = "team/integration",
  runner: GitRunner = new GitRunner(),
): Promise<IntegrationBranchInfo> {
  const branchRes = await runner.run(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: repoRoot });
  const sourceBranch = branchRes.stdout.trim();
  const sourceHeadSha = await runner.revParse(repoRoot, "HEAD");

  const refName = `refs/heads/${integrationBranch}`;
  const existing = await runner.run(["rev-parse", "--verify", refName], {
    cwd: repoRoot,
    check: false,
  });
  let integrationSha: string;
  if (existing.exitCode === 0) {
    integrationSha = existing.stdout.trim();
  } else {
    await runner.run(["branch", integrationBranch, sourceHeadSha], { cwd: repoRoot });
    integrationSha = sourceHeadSha;
  }

  return { sourceBranch, sourceHeadSha, integrationSha };
}
