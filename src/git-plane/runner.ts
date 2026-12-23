/** Safe async Git subprocess runner (sole Git CLI execution boundary). */

import { spawn } from "node:child_process";

import { GitCommandError } from "../domain/index.js";

export interface GitCmdResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface GitRunOptions {
  cwd: string;
  timeoutSeconds?: number;
  check?: boolean;
  stdinBytes?: Buffer;
  withIdentity?: boolean;
}

export interface GitRunnerConfig {
  defaultTimeoutSeconds?: number;
  gitExecutable?: string;
  committerName?: string;
  committerEmail?: string;
}

export class GitRunner {
  private readonly defaultTimeoutSeconds: number;
  private readonly gitExecutable: string;
  private readonly committerName: string;
  private readonly committerEmail: string;

  constructor(config: GitRunnerConfig = {}) {
    this.defaultTimeoutSeconds = config.defaultTimeoutSeconds ?? 60;
    this.gitExecutable = config.gitExecutable ?? "git";
    this.committerName = config.committerName ?? "AI Team Runtime";
    this.committerEmail = config.committerEmail ?? "ai-team@local.invalid";
  }

  /** Run `git` with argument array (`shell: false`), explicit `cwd`, and `timeout`. */
  async run(args: readonly string[], options: GitRunOptions): Promise<GitCmdResult> {
    const prefix = ["-c", "core.quotepath=false", "-c", "safe.directory=*"];
    if (options.withIdentity) {
      prefix.push(
        "-c",
        `user.name=${this.committerName}`,
        "-c",
        `user.email=${this.committerEmail}`,
      );
    }
    const fullArgs = [...prefix, ...args];
    const timeoutMs = (options.timeoutSeconds ?? this.defaultTimeoutSeconds) * 1000;
    const check = options.check ?? true;

    return new Promise<GitCmdResult>((resolve, reject) => {
      const child = spawn(this.gitExecutable, fullArgs, {
        cwd: options.cwd,
        shell: false,
        windowsHide: true,
        stdio: [options.stdinBytes ? "pipe" : "ignore", "pipe", "pipe"],
      });

      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];
      let timedOut = false;
      let settled = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);

      child.stdout?.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
      child.stderr?.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

      child.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new GitCommandError(`Failed to spawn git: ${err.message}`, -1, err.message));
      });

      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);

        const stdout = Buffer.concat(stdoutChunks).toString("utf8");
        const stderr = Buffer.concat(stderrChunks).toString("utf8");
        const exitCode = code ?? -1;

        if (timedOut) {
          reject(
            new GitCommandError(
              `git ${args.join(" ")} timed out after ${timeoutMs / 1000}s`,
              -1,
              stderr,
            ),
          );
          return;
        }
        if (check && exitCode !== 0) {
          reject(
            new GitCommandError(
              `git ${args.join(" ")} failed (exit ${exitCode}): ${stderr.trim() || stdout.trim()}`,
              exitCode,
              stderr,
            ),
          );
          return;
        }
        resolve({ exitCode, stdout, stderr });
      });

      if (options.stdinBytes && child.stdin) {
        child.stdin.on("error", () => {
          // Ignore EPIPE if git exits early before draining stdin.
        });
        child.stdin.end(options.stdinBytes);
      }
    });
  }

  async revParse(cwd: string, rev: string): Promise<string> {
    const res = await this.run(["rev-parse", "--verify", rev], { cwd });
    return res.stdout.trim();
  }

  async isAncestor(cwd: string, ancestor: string, descendant: string): Promise<boolean> {
    const res = await this.run(["merge-base", "--is-ancestor", ancestor, descendant], {
      cwd,
      check: false,
    });
    return res.exitCode === 0;
  }
}
