/** Explicit human-triggered delivery to user branch and read-only changelog diff helpers. */

import { GitPlaneError, redactText } from "../domain/index.js";
import { GitRunner } from "./runner.js";

export async function isWorkingTreeClean(
  repoRoot: string,
  runner: GitRunner = new GitRunner(),
): Promise<boolean> {
  const res = await runner.run(["status", "--porcelain"], { cwd: repoRoot });
  return res.stdout.trim() === "";
}

export async function getRevisionDiff(
  repoRoot: string,
  options: {
    gitSha: string;
    parentSha?: string | null;
    runner?: GitRunner;
    maxChars?: number;
  },
): Promise<string> {
  const runner = options.runner ?? new GitRunner();
  const maxChars = options.maxChars ?? 12_000;
  const res = options.parentSha
    ? await runner.run(["diff", options.parentSha, options.gitSha], { cwd: repoRoot, check: false })
    : await runner.run(["show", "--format=", "--stat", options.gitSha], {
        cwd: repoRoot,
        check: false,
      });
  let text = redactText(res.stdout.trim());
  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars)}\n... (diff truncated)`;
  }
  return text;
}

/** Explicitly merge `team/integration` into user target branch after clean-tree check. */
export async function deliverToTargetBranch(
  repoRoot: string,
  options: {
    targetBranch: string;
    integrationBranch?: string;
    runner?: GitRunner;
  },
): Promise<string> {
  const runner = options.runner ?? new GitRunner();
  const integrationBranch = options.integrationBranch ?? "team/integration";

  if (!(await isWorkingTreeClean(repoRoot, runner))) {
    throw new GitPlaneError(
      "Target repository working tree is not clean; commit or stash changes before delivery.",
    );
  }

  const branchRes = await runner.run(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: repoRoot });
  const currentBranch = branchRes.stdout.trim();
  if (currentBranch !== options.targetBranch) {
    throw new GitPlaneError(
      `Current branch is "${currentBranch}", expected "${options.targetBranch}" for delivery.`,
    );
  }

  const integrationRef = `refs/heads/${integrationBranch}`;
  await runner.run(
    [
      "merge",
      "--no-ff",
      integrationRef,
      "-m",
      `Deliver ${integrationBranch} into ${options.targetBranch}`,
    ],
    { cwd: repoRoot, withIdentity: true },
  );
  return runner.revParse(repoRoot, "HEAD");
}
