/** Serialized MergeGate enforcing single-version --no-ff merge + CAS ref advance. */

import { randomUUID } from "node:crypto";

import { normalizePosixRelpath, type MergeOutcome } from "../domain/index.js";
import type { DirectoryVerifierPort, MergeStorePort } from "./protocols.js";
import { GitRunner } from "./runner.js";
import { WorktreeManager } from "./worktree.js";

export type BeforeCasHook = () => Promise<void>;

export interface MergeGateOptions {
  repoRoot: string;
  store: MergeStorePort;
  verifier: DirectoryVerifierPort;
  worktrees?: WorktreeManager;
  runner?: GitRunner;
}

export class MergeGate {
  private readonly repoRoot: string;
  private readonly store: MergeStorePort;
  private readonly verifier: DirectoryVerifierPort;
  private readonly runner: GitRunner;
  private readonly worktrees: WorktreeManager;

  constructor(options: MergeGateOptions) {
    this.repoRoot = options.repoRoot;
    this.store = options.store;
    this.verifier = options.verifier;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
  }

  /** Claim and process the head queued merge entry, or return null if queue/lock idle. */
  async processNext(
    runId: string,
    options: {
      verificationCommand: readonly string[] | string;
      timeoutSeconds?: number;
      beforeCasHook?: BeforeCasHook;
    },
  ): Promise<MergeOutcome | null> {
    const entry = this.store.claimNextMerge(runId);
    if (entry === null) {
      return null;
    }

    const run = this.store.getRun(runId);
    if (entry.contractEpoch !== run.contractEpoch) {
      const reason = `Contract epoch stale: entry=${entry.contractEpoch}, run=${run.contractEpoch}`;
      this.store.markMergeStale(entry.queueId, reason);
      return {
        queueId: entry.queueId,
        ticketId: entry.ticketId,
        status: "stale",
        reason,
      };
    }

    const ticket = this.store.getTicket(entry.ticketId);
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const expectedHead = await this.runner.revParse(this.repoRoot, integrationRef);

    const shadowId = `merge-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const mergeWt = await this.worktrees.createShadowWorktree(
      this.repoRoot,
      shadowId,
      expectedHead,
    );

    try {
      const mergeRes = await this.runner.run(
        ["merge", "--no-ff", "--no-commit", entry.candidateSha],
        { cwd: mergeWt, check: false, withIdentity: true },
      );
      if (mergeRes.exitCode !== 0) {
        const errMsg = (mergeRes.stderr || mergeRes.stdout || "merge conflict").trim();
        this.store.markMergeRejected(entry.queueId, errMsg);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "merge_conflict",
          logTail: errMsg,
        };
      }

      const ver = await this.verifier.verifyInDirectory(mergeWt, options.verificationCommand, {
        testedAgainstRev: entry.basedOnRevId,
        testedAgainstSha: expectedHead,
        timeoutSeconds: options.timeoutSeconds ?? 120,
      });
      if (!ver.passed) {
        const errMsg = ver.logTail || `Verification failed with exit code ${ver.exitCode}`;
        this.store.markMergeRejected(entry.queueId, errMsg);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "verification_failed",
          logTail: ver.logTail,
        };
      }

      this.store.markMergeMerging(entry.queueId);

      const mergeHeadCheck = await this.runner.run(["rev-parse", "--verify", "MERGE_HEAD"], {
        cwd: mergeWt,
        check: false,
      });
      if (mergeHeadCheck.exitCode !== 0) {
        const reason = "Candidate commit contains no new changes relative to integration HEAD";
        this.store.markMergeRejected(entry.queueId, reason);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "already_up_to_date",
          logTail: reason,
        };
      }

      const commitMsg = `Merge ${entry.branchName} (${entry.ticketId}): ${ticket.title}`;
      await this.runner.run(["commit", "-m", commitMsg], {
        cwd: mergeWt,
        withIdentity: true,
      });
      const mergedSha = await this.runner.revParse(mergeWt, "HEAD");

      if (options.beforeCasHook) {
        await options.beforeCasHook();
      }

      const casRes = await this.runner.run(
        ["update-ref", integrationRef, mergedSha, expectedHead],
        { cwd: this.repoRoot, check: false },
      );
      if (casRes.exitCode !== 0) {
        const reason = `CAS mismatch on ${integrationRef}: expected ${expectedHead}`;
        this.store.requeueMerge(entry.queueId, reason);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "cas_conflict",
          reason,
        };
      }

      const filesRes = await this.runner.run(["diff", "--name-only", expectedHead, mergedSha], {
        cwd: this.repoRoot,
      });
      const filesChanged = [
        ...new Set(
          filesRes.stdout
            .split(/\r?\n/)
            .filter((line) => line.trim().length > 0)
            .map((line) => normalizePosixRelpath(line)),
        ),
      ].sort();
      const statRes = await this.runner.run(["diff", "--stat", expectedHead, mergedSha], {
        cwd: this.repoRoot,
      });

      const fixedBugIds = ticket.kind === "bug" ? [ticket.ticketId] : [];
      const rev = this.store.completeMergeSuccess({
        queueId: entry.queueId,
        mergedSha,
        parentSha: expectedHead,
        summary: ticket.title,
        rationale: ticket.objective,
        moduleId: ticket.moduleId,
        fixedBugIds,
        filesChanged,
        diffStat: statRes.stdout.trim(),
      });

      return {
        queueId: entry.queueId,
        ticketId: entry.ticketId,
        status: "merged",
        revId: rev.revId,
        mergedSha,
      };
    } finally {
      await this.worktrees.removeWorktree(this.repoRoot, mergeWt);
    }
  }
}
