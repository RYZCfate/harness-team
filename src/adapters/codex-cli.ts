/** Standard HarnessAdapter for OpenAI Codex CLI (`codex exec --json` + `resume`). */

import { spawn, type ChildProcess } from "node:child_process";
import readline from "node:readline";

import {
  redactText,
  renderWakeupPrompt,
  resolvePortableSpawn,
  type AdapterCapabilities,
  type HarnessCliSlot,
  type NormalizedEvent,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter } from "./base.js";
import { buildCodexExecArgs, normalizeCodexJsonEvent } from "./codex-cli-args.js";
import { resolveSecretEnvRefs } from "./deepseek-harness.js";

export { buildCodexExecArgs, normalizeCodexJsonEvent } from "./codex-cli-args.js";
export type { CodexExecArgsOptions } from "./codex-cli-args.js";

export class CodexCliAdapter implements HarnessAdapter {
  readonly capabilities: AdapterCapabilities = {
    supportsResume: true,
    supportsMcpInjection: true,
    supportsPermissionHook: false,
    reportsUsage: true,
    supportsSandbox: true,
  };

  private readonly slot: HarnessCliSlot;
  private readonly turnTimeoutMs: number;
  private readonly sessionIds = new Map<string, string>();
  private readonly activeProcesses = new Map<string, ChildProcess>();

  constructor(slot: HarnessCliSlot, options?: { turnTimeoutMs?: number }) {
    this.slot = slot;
    this.turnTimeoutMs = options?.turnTimeoutMs ?? 300_000;
  }

  getSessionId(runId: string, agentId: string): string | undefined {
    return this.sessionIds.get(`${runId}:${agentId}`);
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const key = `${ctx.runId}:${ctx.agentId}`;
    const existingSessionId = this.sessionIds.get(key) ?? ctx.nativeSessionId ?? null;
    const isResume = existingSessionId !== null;
    const prompt = renderWakeupPrompt(ctx, isResume);

    const sandboxMode: "read-only" | "workspace-write" =
      policy.writeScope.length === 0 ? "read-only" : "workspace-write";
    const codexArgs = buildCodexExecArgs({
      model: this.slot.model,
      worktree,
      mcpEndpoint,
      turnToken: ctx.turnToken,
      sandboxMode,
      resumeSessionId: existingSessionId,
      reasoningEffort: policy.reasoningEffort ?? null,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      extraArgs: this.slot.extra_args,
    });

    const spawnSpec = resolvePortableSpawn(this.slot.command, codexArgs);
    const secretOverlay = resolveSecretEnvRefs(this.slot.env_refs);
    const child = spawn(spawnSpec.command, [...spawnSpec.args], {
      cwd: worktree,
      env: { ...process.env, ...spawnSpec.envOverlay, ...secretOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spawnSpec.windowsVerbatimArguments,
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.activeProcesses.set(ctx.turnToken, child);

    const stderrChunks: Buffer[] = [];
    child.stderr?.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, this.turnTimeoutMs);

    const spawnErrPromise = new Promise<Error | null>((resolve) => {
      child.once("error", (err) => resolve(err));
      child.once("spawn", () => resolve(null));
    });
    const closePromise = new Promise<number | null>((resolve) => {
      child.once("close", (code) => resolve(code));
    });

    try {
      const spawnErr = await spawnErrPromise;
      if (spawnErr) {
        yield {
          kind: "error",
          summary: redactText(`Failed to start Codex CLI (${this.slot.command}): ${spawnErr.message}`),
          data: { errorCode: "CODEX_SPAWN_ERROR", sessionId: existingSessionId },
          tokens: 0,
          costUsd: 0,
        };
        return;
      }

      if (child.stdin) {
        child.stdin.end(prompt, "utf8");
      }

      let currentSessionId = existingSessionId ?? `${ctx.runId}:${ctx.agentId}`;
      if (child.stdout) {
        const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
        for await (const line of rl) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed) as Record<string, unknown>;
            const { event, sessionId } = normalizeCodexJsonEvent(parsed, currentSessionId);
            if (sessionId) {
              currentSessionId = sessionId;
              this.sessionIds.set(key, sessionId);
            }
            yield event;
          } catch {
            yield {
              kind: "thought",
              summary: redactText(trimmed).slice(0, 4000),
              data: { sessionId: currentSessionId },
              tokens: 0,
              costUsd: 0,
            };
          }
        }
      }

      const exitCode = await closePromise;
      if (timedOut) {
        yield {
          kind: "error",
          summary: `Codex turn timed out after ${Math.round(this.turnTimeoutMs / 1000)}s`,
          data: { errorCode: "CODEX_TIMEOUT", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0,
        };
      } else if (exitCode !== 0) {
        const stderrText = redactText(Buffer.concat(stderrChunks).toString("utf8").trim());
        yield {
          kind: "error",
          summary: `Codex CLI exited with code ${exitCode}${stderrText ? `: ${stderrText.slice(0, 600)}` : ""}`,
          data: { errorCode: "CODEX_EXIT_NONZERO", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0,
        };
      }
    } finally {
      clearTimeout(timer);
      this.activeProcesses.delete(ctx.turnToken);
    }
  }

  async cancel(runToken: string): Promise<void> {
    const child = this.activeProcesses.get(runToken);
    if (child && !child.killed) {
      child.kill();
    }
    this.activeProcesses.delete(runToken);
  }

  async healthcheck(): Promise<boolean> {
    const spec = resolvePortableSpawn(this.slot.command, ["--version"]);
    return new Promise<boolean>((resolve) => {
      const child = spawn(spec.command, [...spec.args], {
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: "ignore",
      });
      const timer = setTimeout(() => {
        child.kill();
        resolve(false);
      }, 5000);
      child.once("error", () => {
        clearTimeout(timer);
        resolve(false);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        resolve(code === 0);
      });
    });
  }
}
