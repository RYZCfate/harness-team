/** Git Worktree & visibility isolation manager (`write_guard` default + optional `strict_sparse`). */

import fs from "node:fs";
import path from "node:path";

import {
  GitPlaneError,
  isIgnoredControlPath,
  normalizePosixRelpath,
  toSparsePattern,
  type IsolationMode,
  type WorktreeInfo,
} from "../domain/index.js";
import { RUNTIME_DIR_NAME } from "./repo-hygiene.js";
import { GitRunner } from "./runner.js";

export const DEFAULT_SHARED_READONLY: readonly string[] = [
  "AGENTS.md",
  "pyproject.toml",
  "package.json",
  "tsconfig.json",
  ".ai_team/plan.md",
];

export const DEFAULT_HIDDEN_TEST_DIRS: readonly string[] = ["tests", "__tests__"];

export function normalizeFsPath(p: string): string {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

export function sameFsPath(left: string, right: string): boolean {
  return normalizeFsPath(left) === normalizeFsPath(right);
}

export function removeDirRecursive(targetDir: string): void {
  if (!fs.existsSync(targetDir)) {
    return;
  }
  fs.rmSync(targetDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
}

export interface CreateAgentWorktreeOptions {
  agentId: string;
  integrationSha: string;
  writeScope: readonly string[];
  contractPaths?: readonly string[];
  sharedReadonly?: readonly string[];
  isolationMode?: IsolationMode;
  hideTests?: boolean;
  hiddenTestDirs?: readonly string[];
}

export class WorktreeManager {
  readonly runner: GitRunner;

  constructor(runner: GitRunner = new GitRunner()) {
    this.runner = runner;
  }

  buildSparsePatterns(
    writeScope: readonly string[],
    contractPaths: readonly string[],
    sharedReadonly: readonly string[] = DEFAULT_SHARED_READONLY,
  ): string[] {
    const seen = new Set<string>();
    const patterns: string[] = [];
    for (const raw of [...writeScope, ...contractPaths, ...sharedReadonly]) {
      const pat = toSparsePattern(raw);
      if (!seen.has(pat)) {
        seen.add(pat);
        patterns.push(pat);
      }
    }
    if (patterns.length === 0) {
      throw new GitPlaneError("Sparse-checkout pattern list cannot be empty");
    }
    return patterns;
  }

  /**
   * Create an isolated agent worktree:
   * - `write_guard` (default): full source tree visible for seamless compilation/LSP;
   *   optionally hides `tests/` directories via non-cone sparse negation so devs cannot overfit tests.
   * - `strict_sparse`: mandatory 4-step sparse-checkout exposing only writeScope + contracts + sharedReadonly.
   */
  async createAgentWorktree(
    repoRoot: string,
    options: CreateAgentWorktreeOptions,
  ): Promise<{ worktreePath: string; branchName: string }> {
    const wtPath = path.resolve(repoRoot, RUNTIME_DIR_NAME, "worktrees", options.agentId);
    const branchName = `team/agent-${options.agentId}`;
    fs.mkdirSync(path.dirname(wtPath), { recursive: true });

    const mode: IsolationMode = options.isolationMode ?? "write_guard";
    const hideTests = options.hideTests ?? false;

    if (mode === "strict_sparse") {
      const patterns = this.buildSparsePatterns(
        options.writeScope,
        options.contractPaths ?? [],
        options.sharedReadonly ?? DEFAULT_SHARED_READONLY,
      );
      await this.runner.run(
        ["worktree", "add", "--no-checkout", "-b", branchName, wtPath, options.integrationSha],
        { cwd: repoRoot },
      );
      await this.runner.run(["sparse-checkout", "init", "--no-cone"], { cwd: wtPath });
      await this.runner.run(["sparse-checkout", "set", "--", ...patterns], { cwd: wtPath });
      await this.runner.run(["checkout"], { cwd: wtPath });
      return { worktreePath: wtPath, branchName };
    }

    // write_guard mode: full tree visible; optionally hide test directories.
    if (hideTests) {
      const hiddenDirs = options.hiddenTestDirs ?? DEFAULT_HIDDEN_TEST_DIRS;
      const patterns = ["/*", ...hiddenDirs.map((dir) => `!/${dir.replace(/^\/+|\/+$/g, "")}/`)];
      await this.runner.run(
        ["worktree", "add", "--no-checkout", "-b", branchName, wtPath, options.integrationSha],
        { cwd: repoRoot },
      );
      await this.runner.run(["sparse-checkout", "init", "--no-cone"], { cwd: wtPath });
      await this.runner.run(["sparse-checkout", "set", "--", ...patterns], { cwd: wtPath });
      await this.runner.run(["checkout"], { cwd: wtPath });
      return { worktreePath: wtPath, branchName };
    }

    await this.runner.run(
      ["worktree", "add", "-b", branchName, wtPath, options.integrationSha],
      { cwd: repoRoot },
    );
    return { worktreePath: wtPath, branchName };
  }

  async syncWorktreeToIntegration(
    wtPath: string,
    integrationSha: string,
  ): Promise<{ syncedCleanly: boolean; conflictFiles: readonly string[] }> {
    const mergeRes = await this.runner.run(["merge", "--no-edit", integrationSha], {
      cwd: wtPath,
      check: false,
      withIdentity: true,
    });
    if (mergeRes.exitCode === 0) {
      return { syncedCleanly: true, conflictFiles: [] };
    }

    const conflictRes = await this.runner.run(["diff", "--name-only", "--diff-filter=U"], {
      cwd: wtPath,
      check: false,
    });
    const conflicts = conflictRes.stdout
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => normalizePosixRelpath(line));
    return { syncedCleanly: false, conflictFiles: conflicts };
  }

  /** Create a detached FULL-tree shadow worktree under `.ai_team/shadow/<shadowId>`. */
  async createShadowWorktree(
    repoRoot: string,
    shadowId: string,
    targetSha: string,
  ): Promise<string> {
    const shadowPath = path.resolve(repoRoot, RUNTIME_DIR_NAME, "shadow", shadowId);
    fs.mkdirSync(path.dirname(shadowPath), { recursive: true });
    await this.runner.run(["worktree", "add", "--detach", shadowPath, targetSha], {
      cwd: repoRoot,
    });
    return shadowPath;
  }

  async removeWorktree(repoRoot: string, wtPath: string): Promise<void> {
    const res = await this.runner.run(["worktree", "remove", "--force", wtPath], {
      cwd: repoRoot,
      check: false,
    });
    if (res.exitCode !== 0 && fs.existsSync(wtPath)) {
      removeDirRecursive(wtPath);
    }
    await this.runner.run(["worktree", "prune"], { cwd: repoRoot, check: false });
  }

  async listWorktrees(repoRoot: string): Promise<WorktreeInfo[]> {
    const res = await this.runner.run(["worktree", "list", "--porcelain"], { cwd: repoRoot });
    const entries: WorktreeInfo[] = [];
    let current: {
      path?: string;
      headSha?: string | null;
      branch?: string | null;
      detached?: boolean;
      prunable?: boolean;
    } = {};

    const flush = (): void => {
      if (current.path !== undefined) {
        entries.push({
          path: current.path,
          headSha: current.headSha ?? null,
          branch: current.branch ?? null,
          detached: Boolean(current.detached),
          prunable: Boolean(current.prunable),
        });
      }
    };

    for (const rawLine of res.stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        flush();
        current = {};
        continue;
      }
      if (line.startsWith("worktree ")) {
        flush();
        current = { path: line.slice("worktree ".length).trim() };
      } else if (line.startsWith("HEAD ")) {
        current.headSha = line.slice("HEAD ".length).trim();
      } else if (line.startsWith("branch ")) {
        current.branch = line.slice("branch ".length).trim();
      } else if (line === "detached") {
        current.detached = true;
      } else if (line.startsWith("prunable")) {
        current.prunable = true;
      }
    }
    flush();
    return entries;
  }

  /** Project an agent's tracked diff and untracked files onto a full shadow worktree. */
  async applyWorktreeChanges(
    agentWtPath: string,
    baseSha: string,
    shadowWtPath: string,
  ): Promise<{ applied: boolean; conflictFiles: readonly string[] }> {
    const diffRes = await this.runner.run(["diff", "--binary", baseSha], { cwd: agentWtPath });
    const conflicts: string[] = [];

    if (diffRes.stdout.trim().length > 0) {
      const applyRes = await this.runner.run(["apply", "--whitespace=nowarn", "-"], {
        cwd: shadowWtPath,
        stdinBytes: Buffer.from(diffRes.stdout, "utf8"),
        check: false,
      });
      if (applyRes.exitCode !== 0) {
        const namesRes = await this.runner.run(["diff", "--name-only", baseSha], {
          cwd: agentWtPath,
          check: false,
        });
        for (const line of namesRes.stdout.split(/\r?\n/)) {
          if (line.trim()) {
            conflicts.push(normalizePosixRelpath(line));
          }
        }
        return { applied: false, conflictFiles: [...new Set(conflicts)].sort() };
      }
    }

    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: agentWtPath,
    });
    for (const raw of untrackedRes.stdout.split(/\r?\n/)) {
      if (!raw.trim()) continue;
      const rel = normalizePosixRelpath(raw);
      if (isIgnoredControlPath(rel)) continue;
      const src = path.join(agentWtPath, rel);
      const dst = path.join(shadowWtPath, rel);
      if (fs.existsSync(dst)) {
        conflicts.push(rel);
        continue;
      }
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
    }

    if (conflicts.length > 0) {
      return { applied: false, conflictFiles: [...new Set(conflicts)].sort() };
    }
    return { applied: true, conflictFiles: [] };
  }
}
