/** Lightweight OpenAI-compatible HTTP tool-calling HarnessAdapter (domain-only imports). */

import fs from "node:fs";
import path from "node:path";

import {
  COLLABORATION_MCP_TOOL_NAMES,
  extractUsageBreakdown,
  isLoopbackUrl,
  normalizePosixRelpath,
  redactText,
  renderDynamicTurnPrompt,
  renderStaticSystemPrompt,
  resolveSecretEnvRef,
  type AdapterCapabilities,
  type NormalizedEvent,
  type OpenAICompatibleSlot,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter, McpToolCaller } from "./base.js";
import { evaluateFileChangeApproval } from "./codex-approval-guard.js";

const MCP_TOOL_NAMES = new Set<string>(COLLABORATION_MCP_TOOL_NAMES);
const MAX_READ_FILE_CHARS = 16_000;
const OBSERVATION_MASK_KEEP_TAIL = 6;
const OBSERVATION_MASK_THRESHOLD = 600;

function maskOldToolObservations(messages: Record<string, unknown>[]): void {
  const cutoff = messages.length - OBSERVATION_MASK_KEEP_TAIL;
  for (let i = 2; i < cutoff; i += 1) {
    const m = messages[i];
    if (m && m.role === "tool" && typeof m.content === "string" && m.content.length > OBSERVATION_MASK_THRESHOLD) {
      messages[i] = {
        ...m,
        content: `[earlier tool output omitted (${m.content.length} chars) to keep prompt compact & cache-friendly]`,
      };
    }
  }
}

function buildToolSpecs(): Record<string, unknown>[] {
  const specs: Record<string, unknown>[] = [
    {
      type: "function",
      function: {
        name: "read_workspace_file",
        description:
          "Read a UTF-8 file relative to the assigned worktree (optional 1-based start_line/end_line slice; truncated at 16KB).",
        parameters: {
          type: "object",
          properties: {
            path: { type: "string" },
            start_line: { type: "integer" },
            end_line: { type: "integer" },
          },
          required: ["path"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "write_workspace_file",
        description: "Write a UTF-8 file strictly inside write_scope relative to the worktree.",
        parameters: {
          type: "object",
          properties: { path: { type: "string" }, content: { type: "string" } },
          required: ["path", "content"],
        },
      },
    },
  ];
  for (const name of [...MCP_TOOL_NAMES].sort()) {
    specs.push({
      type: "function",
      function: {
        name,
        description: `AI Team collaboration MCP tool \`${name}\`.`,
        parameters: { type: "object", additionalProperties: true },
      },
    });
  }
  return specs;
}

export class OpenAICompatibleAdapter implements HarnessAdapter {
  private readonly slot: OpenAICompatibleSlot;
  private readonly mcpCaller: McpToolCaller;
  private readonly maxSteps: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sourceEnv: NodeJS.ProcessEnv;
  private readonly cancelFlags = new Map<string, { value: boolean }>();

  constructor(options: {
    slot: OpenAICompatibleSlot;
    mcpCaller: McpToolCaller;
    maxSteps?: number;
    fetchImpl?: typeof fetch;
    sourceEnv?: NodeJS.ProcessEnv;
  }) {
    this.slot = options.slot;
    this.mcpCaller = options.mcpCaller;
    this.maxSteps = options.maxSteps ?? 16;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sourceEnv = options.sourceEnv ?? process.env;
  }

  get capabilities(): AdapterCapabilities {
    return {
      supportsResume: false,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: false,
    };
  }

  private resolveApiKey(): string {
    const ref = this.slot.api_key_ref;
    if (!ref.startsWith("env:")) {
      throw new Error(`Unsupported SecretRef scheme for runtime resolution: "${ref}"`);
    }
    const val = resolveSecretEnvRef(ref, this.sourceEnv);
    if (val) return val;
    if (isLoopbackUrl(this.slot.base_url)) return "local-no-key";
    throw new Error(`Env var "${ref.slice("env:".length)}" is not set for slot "${this.slot.slot_id}"`);
  }

  private execWorkspaceTool(
    name: string,
    args: Record<string, unknown>,
    worktree: string,
    policy: SecurityPolicy,
  ): { resultText: string; event: NormalizedEvent } {
    const rel = normalizePosixRelpath(String(args.path ?? ""));
    const wtResolved = path.resolve(worktree);
    const target = path.resolve(wtResolved, rel);
    if (!target.startsWith(wtResolved + path.sep) && target !== wtResolved) {
      throw new Error(`Path escapes worktree: ${rel}`);
    }

    if (name === "read_workspace_file") {
      const raw = fs.readFileSync(target, "utf8");
      const startLine = Number(args.start_line);
      const endLine = Number(args.end_line);
      let slice = raw;
      if (Number.isInteger(startLine) && startLine >= 1) {
        const lines = raw.split(/\r?\n/);
        const endIdx =
          Number.isInteger(endLine) && endLine >= startLine ? endLine : Math.min(lines.length, startLine + 250);
        slice = lines.slice(startLine - 1, endIdx).join("\n");
      }
      if (slice.length > MAX_READ_FILE_CHARS) {
        slice = `${slice.slice(0, MAX_READ_FILE_CHARS)}\n...[truncated at ${MAX_READ_FILE_CHARS} chars; pass start_line/end_line to read specific lines]`;
      }
      return {
        resultText: slice,
        event: { kind: "tool_call", summary: `read ${rel}`, data: { tool: name, path: rel }, tokens: 0, costUsd: 0 },
      };
    }

    const verdict = evaluateFileChangeApproval([rel], { ...policy, worktreeRoot: wtResolved });
    if (verdict.decision === "decline") {
      throw new Error(`Write denied outside write_scope or frozen path: ${rel}`);
    }

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, String(args.content ?? ""), "utf8");
    return {
      resultText: JSON.stringify({ ok: true, path: rel }),
      event: { kind: "file_edit", summary: `write ${rel}`, data: { path: rel }, tokens: 0, costUsd: 0 },
    };
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    _mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const cancelFlag = { value: false };
    this.cancelFlags.set(ctx.turnToken, cancelFlag);

    let apiKey: string;
    try {
      apiKey = this.resolveApiKey();
    } catch (err) {
      this.cancelFlags.delete(ctx.turnToken);
      yield { kind: "error", summary: redactText(String(err)), data: {}, tokens: 0, costUsd: 0 };
      return;
    }

    // Strict Static-First layout: byte-stable system prefix maximizes OpenAI / DeepSeek KV Prefix Cache!
    const staticSystem =
      "You are an isolated engineering team agent. Use workspace file tools and MCP collaboration tools strictly within your write_scope.\n\n" +
      renderStaticSystemPrompt(ctx);
    const messages: Record<string, unknown>[] = [
      { role: "system", content: staticSystem },
      { role: "user", content: renderDynamicTurnPrompt(ctx, false) },
    ];
    const tools = buildToolSpecs();
    const endpoint = `${this.slot.base_url.replace(/\/+$/, "")}/chat/completions`;
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };

    try {
      for (let step = 0; step < this.maxSteps; step += 1) {
        if (cancelFlag.value) {
          yield { kind: "error", summary: "Turn cancelled", data: {}, tokens: 0, costUsd: 0 };
          return;
        }

        if (step >= 3) {
          maskOldToolObservations(messages);
        }

        const resp = await this.fetchImpl(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: this.slot.model,
            messages,
            tools,
            tool_choice: "auto",
          }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          yield {
            kind: "error",
            summary: redactText(`API HTTP ${resp.status}: ${text.slice(0, 200)}`),
            data: {},
            tokens: 0,
            costUsd: 0,
          };
          return;
        }

        const data = (await resp.json()) as Record<string, unknown>;
        const usage = data.usage as Record<string, unknown> | undefined;
        if (usage && typeof usage === "object") {
          const breakdown = extractUsageBreakdown(usage, this.slot.model);
          yield {
            kind: "usage",
            summary: "API usage",
            data: {
              input_tokens: breakdown.inputTokens,
              cached_input_tokens: breakdown.cachedInputTokens,
              output_tokens: breakdown.outputTokens,
            },
            tokens: breakdown.totalTokens,
            costUsd: breakdown.costUsd,
          };
        }

        const choices = Array.isArray(data.choices) ? (data.choices as Record<string, unknown>[]) : [];
        const msg = (choices[0]?.message as Record<string, unknown> | undefined) ?? {};
        messages.push(msg);

        if (typeof msg.content === "string" && msg.content.trim()) {
          yield {
            kind: "thought",
            summary: redactText(msg.content.slice(0, 240)),
            data: {},
            tokens: 0,
            costUsd: 0,
          };
        }

        const toolCalls = Array.isArray(msg.tool_calls)
          ? (msg.tool_calls as Record<string, unknown>[])
          : [];
        if (toolCalls.length === 0) {
          yield { kind: "done", summary: "OpenAI-compatible turn completed", data: {}, tokens: 0, costUsd: 0 };
          return;
        }

        let shouldExit = false;
        for (const tc of toolCalls) {
          const tcId = String(tc.id ?? "");
          const fn = (tc.function as Record<string, unknown> | undefined) ?? {};
          const fnName = String(fn.name ?? "");
          const rawArgs = fn.arguments ?? "{}";
          const parsedArgs: Record<string, unknown> =
            typeof rawArgs === "string"
              ? (JSON.parse(rawArgs || "{}") as Record<string, unknown>)
              : (rawArgs as Record<string, unknown>);

          let resultText: string;
          if (fnName === "read_workspace_file" || fnName === "write_workspace_file") {
            try {
              const out = this.execWorkspaceTool(fnName, parsedArgs, worktree, policy);
              resultText = out.resultText;
              yield out.event;
            } catch (err) {
              resultText = JSON.stringify({ ok: false, error: String(err) });
              yield { kind: "tool_call", summary: `${fnName} denied`, data: { tool: fnName }, tokens: 0, costUsd: 0 };
            }
          } else if (MCP_TOOL_NAMES.has(fnName)) {
            const mcpResp = await this.mcpCaller.callTool(ctx.turnToken, fnName, parsedArgs);
            resultText = JSON.stringify(mcpResp);
            yield {
              kind: "tool_call",
              summary: `${fnName} -> ${mcpResp.code}`,
              data: { tool: fnName, code: mcpResp.code },
              tokens: 0,
              costUsd: 0,
            };
            if (mcpResp.directive === "EXIT_TURN") {
              shouldExit = true;
            }
          } else {
            resultText = JSON.stringify({ ok: false, error: `Unknown tool: ${fnName}` });
          }

          messages.push({ role: "tool", tool_call_id: tcId, content: resultText });
        }

        if (shouldExit) {
          yield { kind: "done", summary: "Exited cleanly after EXIT_TURN", data: {}, tokens: 0, costUsd: 0 };
          return;
        }
      }

      yield { kind: "done", summary: "Reached maxSteps limit", data: {}, tokens: 0, costUsd: 0 };
    } finally {
      this.cancelFlags.delete(ctx.turnToken);
    }
  }

  async cancel(runToken: string): Promise<void> {
    const flag = this.cancelFlags.get(runToken);
    if (flag) flag.value = true;
  }

  async healthcheck(): Promise<boolean> {
    try {
      this.resolveApiKey();
      return true;
    } catch {
      return false;
    }
  }
}
