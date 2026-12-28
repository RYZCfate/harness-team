/** Official HarnessAdapter for Claude Code CLI (`claude -p --output-format stream-json` + `--resume` + PreToolUse ScopeGuard hook). */

import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

import {
  redactText,
  renderDynamicTurnPrompt,
  renderStaticSystemPrompt,
  resolveSecretEnvRefs,
  type AdapterCapabilities,
  type HarnessCliSlot,
  type NormalizedEvent,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter } from "./base.js";
import {
  buildClaudeExecArgs,
  buildClaudeMcpConfigJson,
  buildClaudeSettingsJson,
  normalizeClaudeJsonEvent,
  renderClaudePreToolUseHookScript,
} from "./claude-code-args.js";
import { probeCliHealthcheck, spawnPortable } from "./shared.js";

export {
  buildClaudeExecArgs,
  buildClaudeMcpConfigJson,
  buildClaudeSettingsJson,
  evaluateClaudePreToolUse,
  normalizeClaudeJsonEvent,
  renderClaudePreToolUseHookScript,
} from "./claude-code-args.js";
export type { ClaudeExecArgsOptions, ClaudePreToolUseOutput } from "./claude-code-args.js";

export class ClaudeCodeAdapter implements HarnessAdapter {
  readonly capabilities: AdapterCapabilities = {
    supportsResume: true,
    supportsMcpInjection: true,
    supportsPermissionHook: true,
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
    // Static-first KV-cache layout: fix role+rules via `--append-system-prompt` on turn 1;
    // subsequent resumed turns send ONLY the compact dynamic turn delta.
    const staticSystemPrompt = isResume ? null : renderStaticSystemPrompt(ctx);
    const prompt = renderDynamicTurnPrompt(ctx, isResume);

    const turnTempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-claude-"));
    const mcpConfigPath = path.join(turnTempDir, "mcp-config.json");
    const hookScriptPath = path.join(turnTempDir, "pre-tool-guard.mjs");
    const settingsPath = path.join(turnTempDir, "settings.json");

    fs.writeFileSync(
      mcpConfigPath,
      JSON.stringify(
        buildClaudeMcpConfigJson({
          mcpEndpoint,
          turnToken: ctx.turnToken,
          extraMcpServers: policy.extraMcpServers,
        }),
        null,
        2,
      ),
      "utf8",
    );
    fs.writeFileSync(hookScriptPath, renderClaudePreToolUseHookScript(policy), "utf8");
    fs.writeFileSync(
      settingsPath,
      JSON.stringify(
        buildClaudeSettingsJson({
          nodeExecPath: process.execPath,
          hookScriptPath,
          enabledHostPlugins: policy.enabledHostPlugins,
          disabledHostPlugins: policy.disabledHostPlugins,
        }),
        null,
        2,
      ),
      "utf8",
    );

    const permissionMode: "plan" | "dontAsk" = policy.writeScope.length === 0 ? "plan" : "dontAsk";
    const claudeArgs = buildClaudeExecArgs({
      model: this.slot.model,
      mcpConfigPath,
      settingsPath,
      permissionMode,
      resumeSessionId: existingSessionId,
      appendSystemPrompt: staticSystemPrompt,
      reasoningEffort: policy.reasoningEffort ?? null,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraArgs: this.slot.extra_args,
    });

    const child = spawnPortable(this.slot.command, claudeArgs, {
      cwd: worktree,
      envOverlay: resolveSecretEnvRefs(this.slot.env_refs),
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
          summary: redactText(`Failed to start Claude Code CLI (${this.slot.command}): ${spawnErr.message}`),
          data: { errorCode: "CLAUDE_SPAWN_ERROR", sessionId: existingSessionId },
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
            const { events, sessionId } = normalizeClaudeJsonEvent(
              parsed,
              currentSessionId,
              this.slot.model,
            );
            if (sessionId) {
              currentSessionId = sessionId;
              this.sessionIds.set(key, sessionId);
            }
            for (const ev of events) yield ev;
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
          summary: `Claude Code turn timed out after ${Math.round(this.turnTimeoutMs / 1000)}s`,
          data: { errorCode: "CLAUDE_TIMEOUT", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0,
        };
      } else if (exitCode !== 0) {
        const stderrText = redactText(Buffer.concat(stderrChunks).toString("utf8").trim());
        yield {
          kind: "error",
          summary: `Claude Code CLI exited with code ${exitCode}${stderrText ? `: ${stderrText.slice(0, 600)}` : ""}`,
          data: { errorCode: "CLAUDE_EXIT_NONZERO", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0,
        };
      }
    } finally {
      clearTimeout(timer);
      this.activeProcesses.delete(ctx.turnToken);
      fs.rmSync(turnTempDir, { recursive: true, force: true });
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
    return probeCliHealthcheck(this.slot.command, 5_000);
  }
}
