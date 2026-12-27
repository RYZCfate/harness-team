/** Serialized MergeGate enforcing single-version --no-ff merge + CAS ref advance. */

import type { MergeOutcome, MergeQueueEntry, TicketRecord } from "../domain/index.js";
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

  private rejectEntry(entry: MergeQueueEntry, reason: string, logTail: string): MergeOutcome {
    this.store.markMergeRejected(entry.queueId, logTail);
    return { queueId: entry.queueId, ticketId: entry.ticketId, status: "rejected", reason, logTail };
  }

  private async verifyAndCommitInShadow(
    mergeWt: string,
    entry: MergeQueueEntry,
    ticket: TicketRecord,
    expectedHead: string,
    verificationCommand: readonly string[] | string,
    timeoutSeconds: number,
  ): Promise<{ mergedSha: string } | MergeOutcome> {
    const mergeRes = await this.runner.run(
      ["merge", "--no-ff", "--no-commit", entry.candidateSha],
      { cwd: mergeWt, check: false, withIdentity: true },
    );
    if (mergeRes.exitCode !== 0) {
      const errMsg = (mergeRes.stderr || mergeRes.stdout || "merge conflict").trim();
      return this.rejectEntry(entry, "merge_conflict", errMsg);
    }

    const ver = await this.verifier.verifyInDirectory(mergeWt, verificationCommand, {
      testedAgainstRev: entry.basedOnRevId,
      testedAgainstSha: expectedHead,
      timeoutSeconds,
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
      return this.rejectEntry(
        entry,
        "already_up_to_date",
        "Candidate commit contains no new changes relative to integration HEAD",
      );
    }

    const commitMsg = `Merge ${entry.branchName} (${entry.ticketId}): ${ticket.title}`;
    await this.runner.run(["commit", "-m", commitMsg], { cwd: mergeWt, withIdentity: true });
    return { mergedSha: await this.runner.revParse(mergeWt, "HEAD") };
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
    if (entry === null) return null;

    const run = this.store.getRun(runId);
    if (entry.contractEpoch !== run.contractEpoch) {
      const reason = `Contract epoch stale: entry=${entry.contractEpoch}, run=${run.contractEpoch}`;
      this.store.markMergeStale(entry.queueId, reason);
      return { queueId: entry.queueId, ticketId: entry.ticketId, status: "stale", reason };
    }

    const ticket = this.store.getTicket(entry.ticketId);
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const expectedHead = await this.runner.revParse(this.repoRoot, integrationRef);

    return this.worktrees.withShadowWorktree(this.repoRoot, "merge", expectedHead, async (mergeWt) => {
      const committed = await this.verifyAndCommitInShadow(
        mergeWt,
        entry,
        ticket,
        expectedHead,
        options.verificationCommand,
        options.timeoutSeconds ?? 120,
      );
      if ("status" in committed) return committed;

      if (options.beforeCasHook) await options.beforeCasHook();

      const casRes = await this.runner.run(
        ["update-ref", integrationRef, committed.mergedSha, expectedHead],
        { cwd: this.repoRoot, check: false },
      );
      if (casRes.exitCode !== 0) {
        const reason = `CAS mismatch on ${integrationRef}: expected ${expectedHead}`;
        this.store.requeueMerge(entry.queueId, reason);
        return { queueId: entry.queueId, ticketId: entry.ticketId, status: "cas_conflict", reason };
      }

      const { filesChanged, diffStat } = await this.runner.diffRangeSummary(
        this.repoRoot,
        expectedHead,
        committed.mergedSha,
      );
      const rev = this.store.completeMergeSuccess({
        queueId: entry.queueId,
        mergedSha: committed.mergedSha,
        parentSha: expectedHead,
        summary: ticket.title,
        rationale: ticket.objective,
        moduleId: ticket.moduleId,
        fixedBugIds: ticket.kind === "bug" ? [ticket.ticketId] : [],
        filesChanged,
        diffStat,
      });

      return {
        queueId: entry.queueId,
        ticketId: entry.ticketId,
        status: "merged",
        revId: rev.revId,
        mergedSha: committed.mergedSha,
      };
    });
  }
}
