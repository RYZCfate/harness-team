/** Deterministic 6-step crash recovery reconciliation protocol. */

import fs from "node:fs";
import path from "node:path";

import type { AgentRecord, RecoveryReport } from "../domain/index.js";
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

  private async cleanResidualWorktrees(
    agents: readonly AgentRecord[],
  ): Promise<{ cleanedShadows: string[]; cleanedOrphans: string[] }> {
    const registeredWts = await this.worktrees.listWorktrees(this.repoRoot);
    const knownAgentPaths = new Set<string>(
      agents
        .filter((a): a is AgentRecord & { worktreePath: string } => a.worktreePath !== null)
        .map((a) => normalizeFsPath(a.worktreePath)),
    );
    const shadowRoot = path.resolve(this.repoRoot, RUNTIME_DIR_NAME, "shadow");
    const worktreesRoot = path.resolve(this.repoRoot, RUNTIME_DIR_NAME, "worktrees");
    const shadowPrefix = `${normalizeFsPath(shadowRoot)}${path.sep}`;
    const wtPrefix = `${normalizeFsPath(worktreesRoot)}${path.sep}`;

    const cleanedShadows: string[] = [];
    const cleanedOrphans: string[] = [];

    for (const wt of registeredWts) {
      const wtPath = path.resolve(wt.path);
      const wtNorm = normalizeFsPath(wtPath);
      if (wtNorm.startsWith(shadowPrefix)) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedShadows.push(wtPath);
      } else if (wtNorm.startsWith(wtPrefix) && !knownAgentPaths.has(wtNorm)) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedOrphans.push(wtPath);
      }
    }

    const sweepDir = (dir: string, keep: Set<string> | null, out: string[]): void => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const child = path.resolve(dir, entry.name);
        if (!keep || !keep.has(normalizeFsPath(child))) {
          removeDirRecursive(child);
          out.push(child);
        }
      }
    };
    sweepDir(shadowRoot, null, cleanedShadows);
    sweepDir(worktreesRoot, knownAgentPaths, cleanedOrphans);

    await this.runner.run(["worktree", "prune"], { cwd: this.repoRoot, check: false });
    return {
      cleanedShadows: [...new Set(cleanedShadows)].sort(),
      cleanedOrphans: [...new Set(cleanedOrphans)].sort(),
    };
  }

  private async reconcileInFlightMerges(
    runId: string,
    integrationRef: string,
  ): Promise<{ backfilledMergeIds: number[]; requeuedMergeIds: number[] }> {
    const backfilledMergeIds: number[] = [];
    const requeuedMergeIds: number[] = [];

    for (const entry of this.store.listInFlightMerges(runId)) {
      const alreadyMerged = await this.runner.isAncestor(
        this.repoRoot,
        entry.candidateSha,
        integrationRef,
      );
      if (!alreadyMerged) {
        this.store.requeueMerge(entry.queueId, "Recovered in-flight merge entry after crash", "recovery");
        requeuedMergeIds.push(entry.queueId);
        continue;
      }

      const ticket = this.store.getTicket(entry.ticketId);
      const headSha = await this.runner.revParse(this.repoRoot, integrationRef);
      const parentRes = await this.runner.run(["rev-parse", "--verify", `${headSha}^1`], {
        cwd: this.repoRoot,
        check: false,
      });
      const parentSha = parentRes.exitCode === 0 ? parentRes.stdout.trim() : null;
      const diff = parentSha
        ? await this.runner.diffRangeSummary(this.repoRoot, parentSha, headSha, false)
        : { filesChanged: [] as string[], diffStat: "" };

      this.store.completeMergeSuccess({
        queueId: entry.queueId,
        mergedSha: headSha,
        parentSha,
        summary: ticket.title,
        rationale: ticket.objective,
        moduleId: ticket.moduleId,
        fixedBugIds: ticket.kind === "bug" ? [ticket.ticketId] : [],
        filesChanged: diff.filesChanged,
        diffStat: diff.diffStat,
        actor: "recovery",
      });
      backfilledMergeIds.push(entry.queueId);
    }

    return { backfilledMergeIds, requeuedMergeIds };
  }

  private async reconcileActiveAgents(
    runId: string,
  ): Promise<{ recoveredAgentIds: string[]; snapshotPaths: string[] }> {
    const recoveredAgentIds: string[] = [];
    const snapshotPaths: string[] = [];

    for (const agent of this.store.listAgentsWithActiveTurn(runId)) {
      let snapStr: string | null = null;
      let resetSha = agent.lastGreenSha;

      if (agent.worktreePath !== null && fs.existsSync(agent.worktreePath)) {
        const headNow = await this.runner.revParse(agent.worktreePath, "HEAD");
        const targetSha = resetSha ?? headNow;
        resetSha = targetSha;
        const clean = await this.runner.isClean(agent.worktreePath, false);
        if (!clean || headNow !== targetSha) {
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

    return { recoveredAgentIds, snapshotPaths };
  }

  /** Execute all 6 deterministic crash recovery steps before serving traffic. */
  async reconcile(runId: string): Promise<RecoveryReport> {
    if (this.lock && !this.lock.isLocked) this.lock.acquire();

    const run = this.store.getRun(runId);
    const agents = this.store.listAgents(runId);
    const { cleanedShadows, cleanedOrphans } = await this.cleanResidualWorktrees(agents);
    const { backfilledMergeIds, requeuedMergeIds } = await this.reconcileInFlightMerges(
      runId,
      `refs/heads/${run.integrationBranch}`,
    );
    const { recoveredAgentIds, snapshotPaths } = await this.reconcileActiveAgents(runId);

    const report: RecoveryReport = {
      runId,
      cleanedShadows,
      cleanedOrphans,
      backfilledMergeIds,
      requeuedMergeIds,
      recoveredAgentIds,
      snapshotPaths,
    };
    this.store.recordRecoveryCompleted(runId, { ...report }, "recovery");
    return report;
  }
}
