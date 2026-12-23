/** Deterministic 6-step crash recovery reconciliation protocol. */

import fs from "node:fs";
import path from "node:path";

import { normalizePosixRelpath, type RecoveryReport } from "../domain/index.js";
import type { InstanceLockPort, RecoveryStorePort } from "./protocols.js";
import { RUNTIME_DIR_NAME } from "./repo-hygiene.js";
import { GitRunner } from "./runner.js";
import { ScopeGuard } from "./scope-guard.js";
import { WorktreeManager, normalizeFsPath, removeDirRecursive } from "./worktree.js";

export interface CrashRecoveryOptions {
  repoRoot: string;
  store: RecoveryStorePort;
  lock?: InstanceLockPort;
  worktrees?: WorktreeManager;
  scopeGuard?: ScopeGuard;
  runner?: GitRunner;
}

export class CrashRecovery {
  private readonly repoRoot: string;
  private readonly store: RecoveryStorePort;
  private readonly lock?: InstanceLockPort;
  private readonly runner: GitRunner;
  private readonly worktrees: WorktreeManager;
  private readonly scopeGuard: ScopeGuard;

  constructor(options: CrashRecoveryOptions) {
    this.repoRoot = path.resolve(options.repoRoot);
    this.store = options.store;
    this.lock = options.lock;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
    this.scopeGuard = options.scopeGuard ?? new ScopeGuard(this.runner);
  }

  /** Execute all 6 deterministic crash recovery steps before serving traffic. */
  async reconcile(runId: string): Promise<RecoveryReport> {
    // Step 1: Acquire single-instance runtime lock if not already held.
    if (this.lock && !this.lock.isLocked) {
      this.lock.acquire();
    }

    // Step 2: Inspect SQLite projections and registered Git worktrees on disk.
    const run = this.store.getRun(runId);
    const agents = this.store.listAgents(runId);
    const registeredWts = await this.worktrees.listWorktrees(this.repoRoot);

    const knownAgentPaths = new Set<string>(
      agents
        .filter((a): a is typeof a & { worktreePath: string } => a.worktreePath !== null)
        .map((a) => normalizeFsPath(a.worktreePath)),
    );
    const shadowRoot = path.resolve(this.repoRoot, RUNTIME_DIR_NAME, "shadow");
    const worktreesRoot = path.resolve(this.repoRoot, RUNTIME_DIR_NAME, "worktrees");
    const shadowRootNorm = normalizeFsPath(shadowRoot);
    const worktreesRootNorm = normalizeFsPath(worktreesRoot);

    const cleanedShadows: string[] = [];
    const cleanedOrphans: string[] = [];

    // Step 3: Clean residual `.ai_team/shadow/*` and orphan worktrees unreferenced in DB.
    for (const wt of registeredWts) {
      const wtPath = path.resolve(wt.path);
      const wtNorm = normalizeFsPath(wtPath);
      if (wtNorm.startsWith(`${shadowRootNorm}${path.sep}`)) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedShadows.push(wtPath);
      } else if (
        wtNorm.startsWith(`${worktreesRootNorm}${path.sep}`) &&
        !knownAgentPaths.has(wtNorm)
      ) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedOrphans.push(wtPath);
      }
    }

    if (fs.existsSync(shadowRoot)) {
      for (const entry of fs.readdirSync(shadowRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const child = path.resolve(shadowRoot, entry.name);
          removeDirRecursive(child);
          cleanedShadows.push(child);
        }
      }
    }

    if (fs.existsSync(worktreesRoot)) {
      for (const entry of fs.readdirSync(worktreesRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const child = path.resolve(worktreesRoot, entry.name);
          if (!knownAgentPaths.has(normalizeFsPath(child))) {
            removeDirRecursive(child);
            cleanedOrphans.push(child);
          }
        }
      }
    }

    await this.runner.run(["worktree", "prune"], { cwd: this.repoRoot, check: false });

    // Step 4: Reconcile in-flight merge_queue (`verifying` | `merging`).
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const inFlightMerges = this.store.listInFlightMerges(runId);
    const backfilledMergeIds: number[] = [];
    const requeuedMergeIds: number[] = [];

    for (const entry of inFlightMerges) {
      const alreadyMerged = await this.runner.isAncestor(
        this.repoRoot,
        entry.candidateSha,
        integrationRef,
      );
      if (alreadyMerged) {
        const ticket = this.store.getTicket(entry.ticketId);
        const headSha = await this.runner.revParse(this.repoRoot, integrationRef);
        const parentRes = await this.runner.run(["rev-parse", "--verify", `${headSha}^1`], {
          cwd: this.repoRoot,
          check: false,
        });
        const parentSha = parentRes.exitCode === 0 ? parentRes.stdout.trim() : null;
        let filesChanged: string[] = [];
        let diffStat = "";
        if (parentSha) {
          const fRes = await this.runner.run(["diff", "--name-only", parentSha, headSha], {
            cwd: this.repoRoot,
            check: false,
          });
          filesChanged = [
            ...new Set(
              fRes.stdout
                .split(/\r?\n/)
                .filter((line) => line.trim().length > 0)
                .map((line) => normalizePosixRelpath(line)),
            ),
          ].sort();
          const sRes = await this.runner.run(["diff", "--stat", parentSha, headSha], {
            cwd: this.repoRoot,
            check: false,
          });
          diffStat = sRes.stdout.trim();
        }
        this.store.completeMergeSuccess({
          queueId: entry.queueId,
          mergedSha: headSha,
          parentSha,
          summary: ticket.title,
          rationale: ticket.objective,
          moduleId: ticket.moduleId,
          filesChanged,
          diffStat,
          actor: "recovery",
        });
        backfilledMergeIds.push(entry.queueId);
      } else {
        this.store.requeueMerge(
          entry.queueId,
          "Recovered in-flight merge entry after crash",
          "recovery",
        );
        requeuedMergeIds.push(entry.queueId);
      }
    }

    // Step 5: Reconcile in-flight agents (`active_run_token IS NOT NULL`).
    const activeAgents = this.store.listAgentsWithActiveTurn(runId);
    const recoveredAgentIds: string[] = [];
    const snapshotPaths: string[] = [];

    for (const agent of activeAgents) {
      let snapStr: string | null = null;
      let resetSha = agent.lastGreenSha;

      if (agent.worktreePath !== null && fs.existsSync(agent.worktreePath)) {
        const targetSha = resetSha ?? (await this.runner.revParse(agent.worktreePath, "HEAD"));
        resetSha = targetSha;
        const statusRes = await this.runner.run(["status", "--porcelain"], {
          cwd: agent.worktreePath,
          check: false,
        });
        const headNow = await this.runner.revParse(agent.worktreePath, "HEAD");
        if (statusRes.stdout.trim().length > 0 || headNow !== targetSha) {
          snapStr = await this.scopeGuard.exportSnapshot({
            repoRoot: this.repoRoot,
            wtPath: agent.worktreePath,
            agentId: agent.agentId,
            baseSha: targetSha,
            reason: "crash_recovery",
          });
          snapshotPaths.push(snapStr);
          await this.scopeGuard.rollbackWorktree(agent.worktreePath, targetSha);
        }
      }

      this.store.reconcileAgentAfterCrash(agent.agentId, snapStr, resetSha, "recovery");
      recoveredAgentIds.push(agent.agentId);
    }

    const report: RecoveryReport = {
      runId,
      cleanedShadows: [...new Set(cleanedShadows)].sort(),
      cleanedOrphans: [...new Set(cleanedOrphans)].sort(),
      backfilledMergeIds,
      requeuedMergeIds,
      recoveredAgentIds,
      snapshotPaths,
    };

    // Step 6: Append RecoveryCompleted event.
    this.store.recordRecoveryCompleted(
      runId,
      {
        runId: report.runId,
        cleanedShadows: report.cleanedShadows,
        cleanedOrphans: report.cleanedOrphans,
        backfilledMergeIds: report.backfilledMergeIds,
        requeuedMergeIds: report.requeuedMergeIds,
        recoveredAgentIds: report.recoveredAgentIds,
        snapshotPaths: report.snapshotPaths,
      },
      "recovery",
    );

    return report;
  }
}
