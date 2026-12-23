/** Zero-trust physical ScopeGuard auditing worktree changes and enforcing rollback. */

import fs from "node:fs";
import path from "node:path";

import {
  isIgnoredControlPath,
  matchesScopePattern,
  normalizePosixRelpath,
  redactText,
  type ScopeCheckResult,
} from "../domain/index.js";
import { RUNTIME_DIR_NAME } from "./repo-hygiene.js";
import { GitRunner } from "./runner.js";

export interface ExportSnapshotInput {
  repoRoot: string;
  wtPath: string;
  agentId: string;
  baseSha: string;
  reason: string;
  outOfScope?: readonly string[];
}

export interface AuditScopeInput {
  repoRoot: string;
  wtPath: string;
  agentId: string;
  baseSha: string;
  lastGreenSha: string;
  writeScope: readonly string[];
  frozenPaths?: readonly string[];
}

export class ScopeGuard {
  private readonly runner: GitRunner;

  constructor(runner: GitRunner = new GitRunner()) {
    this.runner = runner;
  }

  /** Collect union of tracked diffs and untracked files, normalized & cache-filtered. */
  async collectChangedFiles(wtPath: string, baseSha: string): Promise<readonly string[]> {
    const diffRes = await this.runner.run(["diff", "--name-only", baseSha], { cwd: wtPath });
    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: wtPath,
    });
    const found = new Set<string>();
    for (const output of [diffRes.stdout, untrackedRes.stdout]) {
      for (const line of output.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const norm = normalizePosixRelpath(line);
        if (!isIgnoredControlPath(norm)) {
          found.add(norm);
        }
      }
    }
    return [...found].sort();
  }

  /** Write a redacted diff + untracked summary under `.ai_team/recovery_snapshots/`. */
  async exportSnapshot(input: ExportSnapshotInput): Promise<string> {
    const diffRes = await this.runner.run(["diff", input.baseSha], {
      cwd: input.wtPath,
      check: false,
    });
    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: input.wtPath,
      check: false,
    });
    const untrackedFiles = untrackedRes.stdout
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0 && !isIgnoredControlPath(line))
      .map((line) => normalizePosixRelpath(line));

    const ts = new Date().toISOString().replace(/[-:.]/g, "");
    const snapDir = path.join(input.repoRoot, RUNTIME_DIR_NAME, "recovery_snapshots");
    const snapPath = path.resolve(snapDir, `${ts}_${input.agentId}_${input.reason}.patch`);

    const headerLines = [
      `# Recovery Snapshot (${input.reason})`,
      `# agent_id: ${input.agentId}`,
      `# base_sha: ${input.baseSha}`,
      `# out_of_scope: ${(input.outOfScope ?? []).join(", ")}`,
      `# untracked_files: ${untrackedFiles.join(", ")}`,
      "",
    ];
    const body = redactText(`${headerLines.join("\n")}${diffRes.stdout}`);

    fs.mkdirSync(snapDir, { recursive: true });
    fs.writeFileSync(snapPath, body, "utf8");
    return snapPath;
  }

  /** Hard-reset and clean an agent worktree back to `targetSha`. */
  async rollbackWorktree(wtPath: string, targetSha: string): Promise<void> {
    await this.runner.run(["reset", "--hard", targetSha], { cwd: wtPath });
    await this.runner.run(["clean", "-fd"], { cwd: wtPath });
  }

  /** Physically audit worktree modifications against scope; snapshot and rollback on violation. */
  async auditAndEnforce(input: AuditScopeInput): Promise<ScopeCheckResult> {
    const changed = await this.collectChangedFiles(input.wtPath, input.baseSha);
    const frozenPaths = input.frozenPaths ?? [];
    const violations: string[] = [];

    for (const relPath of changed) {
      const inScope = input.writeScope.some((pat) => matchesScopePattern(relPath, pat));
      const isFrozen = frozenPaths.some((pat) => matchesScopePattern(relPath, pat));
      if (!inScope || isFrozen) {
        violations.push(relPath);
      }
    }

    if (violations.length === 0) {
      return {
        ok: true,
        changedFiles: changed,
        outOfScope: [],
        snapshotPath: null,
        resetToSha: null,
      };
    }

    const snapPath = await this.exportSnapshot({
      repoRoot: input.repoRoot,
      wtPath: input.wtPath,
      agentId: input.agentId,
      baseSha: input.baseSha,
      reason: "scope_violation",
      outOfScope: violations,
    });
    await this.rollbackWorktree(input.wtPath, input.lastGreenSha);
    return {
      ok: false,
      changedFiles: changed,
      outOfScope: violations,
      snapshotPath: snapPath,
      resetToSha: input.lastGreenSha,
    };
  }

  /** Audit changes physically, then commit in-scope changes and return new HEAD SHA. */
  async commitVerifiedChanges(
    input: AuditScopeInput & { commitMessage: string },
  ): Promise<{ check: ScopeCheckResult; newSha: string | null }> {
    const check = await this.auditAndEnforce(input);
    if (!check.ok) {
      return { check, newSha: null };
    }
    if (check.changedFiles.length === 0) {
      const headSha = await this.runner.revParse(input.wtPath, "HEAD");
      return { check, newSha: headSha };
    }

    await this.runner.run(["add", "--", ...check.changedFiles], { cwd: input.wtPath });
    const status = await this.runner.run(["status", "--porcelain"], { cwd: input.wtPath });
    if (status.stdout.trim().length > 0) {
      await this.runner.run(["commit", "-m", input.commitMessage], {
        cwd: input.wtPath,
        withIdentity: true,
      });
    }
    const newSha = await this.runner.revParse(input.wtPath, "HEAD");
    return { check, newSha };
  }
}
