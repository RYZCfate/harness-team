/** Explicit human-triggered delivery to user branch and read-only changelog diff helpers. */

import { GitPlaneError, redactText } from "../domain/index.js";
import { GitRunner } from "./runner.js";

export async function isWorkingTreeClean(
  repoRoot: string,
  runner: GitRunner = new GitRunner(),
): Promise<boolean> {
  return runner.isClean(repoRoot);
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

export interface IntegrationSummaryDiff {
  readonly targetBranch: string;
  readonly integrationBranch: string;
  readonly filesChanged: readonly string[];
  readonly insertions: number;
  readonly deletions: number;
  readonly statText: string;
  readonly diff: string;
}

/** PR-style net summary diff between target branch and `team/integration` (`target...integration`). */
export async function getIntegrationSummaryDiff(
  repoRoot: string,
  options: {
    targetBranch: string;
    integrationBranch?: string;
    runner?: GitRunner;
    maxChars?: number;
  },
): Promise<IntegrationSummaryDiff> {
  const runner = options.runner ?? new GitRunner();
  const integrationBranch = options.integrationBranch ?? "team/integration";
  const maxChars = options.maxChars ?? 20_000;
  const range = `${options.targetBranch}...${integrationBranch}`;

  const [numstatRes, statRes, diffRes] = await Promise.all([
    runner.run(["diff", "--numstat", range], { cwd: repoRoot, check: false }),
    runner.run(["diff", "--stat", range], { cwd: repoRoot, check: false }),
    runner.run(["diff", range], { cwd: repoRoot, check: false }),
  ]);

  const filesChanged: string[] = [];
  let insertions = 0;
  let deletions = 0;
  for (const line of numstatRes.stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("\t");
    if (parts.length >= 3) {
      const ins = Number(parts[0]);
      const del = Number(parts[1]);
      if (Number.isFinite(ins)) insertions += ins;
      if (Number.isFinite(del)) deletions += del;
      filesChanged.push(parts.slice(2).join("\t"));
    }
  }

  let diff = redactText(diffRes.stdout.trim());
  if (diff.length > maxChars) {
    diff = `${diff.slice(0, maxChars)}\n... (diff truncated)`;
  }
  return {
    targetBranch: options.targetBranch,
    integrationBranch,
    filesChanged,
    insertions,
    deletions,
    statText: redactText(statRes.stdout.trim()),
    diff,
  };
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

  const currentBranch = await runner.currentBranch(repoRoot);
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
