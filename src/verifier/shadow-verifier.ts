/** Hidden full-tree Shadow Verifier and Bug Freshness Gate. */

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

import {
  VerificationError,
  redactText,
  resolvePortableSpawn,
  type FreshnessCheckResult,
  type VerificationResult,
} from "../domain/index.js";
import { WorktreeManager } from "../git-plane/index.js";

export const MAX_LOG_TAIL_LINES = 40;

/** Parse a command string (POSIX-like quoting) or argument array into a non-empty argv tuple. */
export function parseCommand(command: readonly string[] | string): string[] {
  if (Array.isArray(command)) {
    const parts = command.map((p) => String(p));
    if (parts.length === 0 || !parts[0]?.trim()) {
      throw new VerificationError("Verification command must not be empty");
    }
    return parts;
  }

  const trimmed = (command as string).trim();
  if (!trimmed) {
    throw new VerificationError("Verification command must not be empty");
  }

  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  let escape = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i]!;
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === "\\" && quote !== "'") {
      escape = true;
      continue;
    }
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (quote !== null) {
    throw new VerificationError("Unclosed quote in verification command");
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  if (tokens.length === 0 || !tokens[0]?.trim()) {
    throw new VerificationError("Verification command must not be empty");
  }
  return tokens;
}

function sanitizeLog(rawOutput: string, shadowPath: string, maxLines = MAX_LOG_TAIL_LINES): string {
  const resolved = path.resolve(shadowPath);
  const posixResolved = resolved.replace(/\\/g, "/");
  let sanitized = rawOutput.split(resolved).join("<shadow>");
  sanitized = sanitized.split(posixResolved).join("<shadow>");
  sanitized = redactText(sanitized);
  const lines = sanitized.split(/\r?\n/);
  const tail = lines.length > maxLines ? lines.slice(-maxLines) : lines;
  return tail.join("\n").trim();
}

export class ShadowVerifier {
  private readonly worktrees: WorktreeManager;

  constructor(worktrees: WorktreeManager = new WorktreeManager()) {
    this.worktrees = worktrees;
  }

  private execCommand(
    argv: readonly string[],
    cwd: string,
    timeoutSeconds: number,
  ): Promise<{ exitCode: number; output: string; timedOut: boolean }> {
    const [exe, ...args] = argv;
    if (!exe) {
      return Promise.reject(new VerificationError("Verification executable must not be empty"));
    }

    const spec = resolvePortableSpawn(exe, args);
    return new Promise((resolve, reject) => {
      const child = spawn(spec.command, [...spec.args], {
        cwd,
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: ["ignore", "pipe", "pipe"],
      });

      const chunks: Buffer[] = [];
      let timedOut = false;
      let settled = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutSeconds * 1000);

      child.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
      child.stderr?.on("data", (chunk: Buffer) => chunks.push(chunk));

      child.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const code = (err as NodeJS.ErrnoException).code;
        if (code === "ENOENT") {
          reject(new VerificationError(`Verification executable not found: ${exe}`));
          return;
        }
        reject(new VerificationError(`Failed to start verification command: ${err.message}`));
      });

      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (timedOut) {
          resolve({
            exitCode: -1,
            output: `Verification timed out after ${timeoutSeconds}s`,
            timedOut: true,
          });
          return;
        }
        resolve({
          exitCode: code ?? -1,
          output: Buffer.concat(chunks).toString("utf8"),
          timedOut: false,
        });
      });
    });
  }

  /** Execute a verification command inside an already-prepared full-tree directory. */
  async verifyInDirectory(
    cwd: string,
    command: readonly string[] | string,
    options: {
      testedAgainstRev: number;
      testedAgainstSha: string;
      timeoutSeconds?: number;
    },
  ): Promise<VerificationResult> {
    const argv = parseCommand(command);
    const { exitCode, output, timedOut } = await this.execCommand(
      argv,
      cwd,
      options.timeoutSeconds ?? 120,
    );
    return {
      verificationRef: `V-${randomUUID().replace(/-/g, "").slice(0, 10)}`,
      testedAgainstRev: options.testedAgainstRev,
      testedAgainstSha: options.testedAgainstSha,
      passed: exitCode === 0 && !timedOut,
      exitCode,
      logTail: sanitizeLog(output, cwd),
      timedOut,
      conflictFiles: [],
    };
  }

  /** Apply agent changes onto a hidden full shadow worktree and run verification. */
  async verifyAgentChanges(
    repoRoot: string,
    options: {
      integrationSha: string;
      integrationRevId: number;
      agentWtPath: string;
      agentBaseSha: string;
      command: readonly string[] | string;
      timeoutSeconds?: number;
    },
  ): Promise<VerificationResult> {
    const argv = parseCommand(options.command);
    const shadowId = `verify-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const shadowPath = await this.worktrees.createShadowWorktree(
      repoRoot,
      shadowId,
      options.integrationSha,
    );

    try {
      const { applied, conflictFiles } = await this.worktrees.applyWorktreeChanges(
        options.agentWtPath,
        options.agentBaseSha,
        shadowPath,
      );
      if (!applied) {
        return {
          verificationRef: `V-${randomUUID().replace(/-/g, "").slice(0, 10)}`,
          testedAgainstRev: options.integrationRevId,
          testedAgainstSha: options.integrationSha,
          passed: false,
          exitCode: -1,
          logTail: `Patch apply conflict on files: ${conflictFiles.join(", ")}`,
          timedOut: false,
          conflictFiles,
        };
      }

      return await this.verifyInDirectory(shadowPath, argv, {
        testedAgainstRev: options.integrationRevId,
        testedAgainstSha: options.integrationSha,
        timeoutSeconds: options.timeoutSeconds ?? 120,
      });
    } finally {
      await this.worktrees.removeWorktree(repoRoot, shadowPath);
    }
  }

  /** Re-run a bug repro command against latest integration; exit 0 => Auto_Closed_Stale. */
  async checkBugFreshness(
    repoRoot: string,
    options: {
      latestIntegrationSha: string;
      latestRevId: number;
      reproCommand: readonly string[] | string;
      timeoutSeconds?: number;
    },
  ): Promise<FreshnessCheckResult> {
    const argv = parseCommand(options.reproCommand);
    const shadowId = `freshness-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const shadowPath = await this.worktrees.createShadowWorktree(
      repoRoot,
      shadowId,
      options.latestIntegrationSha,
    );

    try {
      const { exitCode, output, timedOut } = await this.execCommand(
        argv,
        shadowPath,
        options.timeoutSeconds ?? 120,
      );
      const stillReproduces = timedOut || exitCode !== 0;
      return {
        testedRevId: options.latestRevId,
        testedSha: options.latestIntegrationSha,
        stillReproduces,
        exitCode,
        resolution: stillReproduces ? "Reproduced" : "Auto_Closed_Stale",
        logTail: sanitizeLog(output, shadowPath),
        timedOut,
      };
    } finally {
      await this.worktrees.removeWorktree(repoRoot, shadowPath);
    }
  }
}
