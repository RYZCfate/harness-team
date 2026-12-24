/** Standard HarnessAdapter for DeepSeek Harness (`dsh`) with `--session-id` incremental resume. */

import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

import {
  redactText,
  renderWakeupPrompt,
  resolvePortableSpawn,
  type AdapterCapabilities,
  type ExternalMcpServerConfig,
  type HarnessCliSlot,
  type NormalizedEvent,
  type NormalizedEventKind,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter } from "./base.js";

const DISABLED_NATIVE_SUBAGENT_IDS: readonly string[] = [
  "subagent",
  "subagent-spawn-in-process",
  "subagent-fork-in-process",
  "tool-subagent-control",
  "agent-team",
  "tool-agent-team",
  "tool-subagent",
  "tool-subagent-fork",
  "workflow-ptc",
  "tool-workflow",
];

/** Resolve `env:VAR_NAME` references from host environment into a subprocess env overlay. */
export function resolveSecretEnvRefs(
  envRefs: Readonly<Record<string, string>>,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [targetVar, ref] of Object.entries(envRefs)) {
    if (ref.startsWith("env:")) {
      const srcVar = ref.slice("env:".length);
      const val = sourceEnv[srcVar];
      if (val) {
        resolved[targetVar] = val;
      }
    }
  }
  return resolved;
}

export interface DshPatchOptions {
  model: string;
  useApiKeyProvider: boolean;
  mcpEndpoint: string;
  turnToken: string;
  provider?: string | null;
  disableNativeSubagents?: boolean;
  extraMcpServers?: readonly ExternalMcpServerConfig[];
  enabledHostPlugins?: readonly string[];
  disabledHostPlugins?: readonly string[];
  sourceEnv?: NodeJS.ProcessEnv;
}

/** Build a Cordis `--patch` YAML overlay for `dsh --profile headless`. */
export function buildDshPatchYaml(options: DshPatchOptions): string {
  const resolvedProvider = options.provider?.trim()
    ? options.provider.trim()
    : options.useApiKeyProvider
      ? "deepseek-official"
      : "deepseek-account";

  const lines: string[] = [
    "- id: authorization",
    "  disabled: false",
    "- id: credentials",
    "  disabled: false",
    "- id: deepseek-account",
    "  disabled: false",
    "- id: agent-default-model",
    "  config:",
    `    provider: ${resolvedProvider}`,
    `    model: ${options.model}`,
  ];

  const blockedIds = new Set(DISABLED_NATIVE_SUBAGENT_IDS);
  if (options.disableNativeSubagents ?? true) {
    for (const pluginId of DISABLED_NATIVE_SUBAGENT_IDS) {
      lines.push(`- id: ${pluginId}`, "  disabled: true");
    }
  }

  for (const pid of options.enabledHostPlugins ?? []) {
    const cleaned = pid.trim();
    if (cleaned && !blockedIds.has(cleaned)) {
      lines.push(`- id: ${cleaned}`, "  disabled: false");
    }
  }
  for (const pid of options.disabledHostPlugins ?? []) {
    const cleaned = pid.trim();
    if (cleaned && !blockedIds.has(cleaned)) {
      lines.push(`- id: ${cleaned}`, "  disabled: true");
    }
  }

  const hasBusMcp =
    options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://");
  const extraMcps = options.extraMcpServers ?? [];

  if (hasBusMcp || extraMcps.length > 0) {
    lines.push(
      "- insert:",
      "    - id: mcp-manager",
      "      name: '@deepseek-ai/dsh-mcp-manager'",
      "      inject:",
      "        - credentials",
      "      config:",
      "        servers:",
    );
    if (hasBusMcp) {
      lines.push(
        "          ai_team:",
        "            transport: streamable-http",
        `            url: "${options.mcpEndpoint}"`,
        "            headers:",
        `              Authorization: "Bearer ${options.turnToken}"`,
      );
    }
    for (const srv of extraMcps) {
      lines.push(`          ${srv.server_id}:`);
      if (srv.transport === "stdio") {
        lines.push("            transport: stdio");
        lines.push(`            command: ${JSON.stringify(srv.command ?? "")}`);
        if (srv.args.length > 0) {
          lines.push(`            args: ${JSON.stringify(srv.args)}`);
        }
        if (srv.cwd) {
          lines.push(`            cwd: ${JSON.stringify(srv.cwd)}`);
        }
        const resolvedEnv = resolveSecretEnvRefs(srv.env_refs, options.sourceEnv);
        if (Object.keys(resolvedEnv).length > 0) {
          lines.push("            env:");
          for (const [k, v] of Object.entries(resolvedEnv)) {
            lines.push(`              ${k}: ${JSON.stringify(v)}`);
          }
        }
      } else {
        lines.push("            transport: streamable-http");
        lines.push(`            url: "${srv.url ?? ""}"`);
        const resolvedHdrs = resolveSecretEnvRefs(srv.header_refs, options.sourceEnv);
        if (Object.keys(resolvedHdrs).length > 0) {
          lines.push("            headers:");
          for (const [k, v] of Object.entries(resolvedHdrs)) {
            lines.push(`              ${k}: ${JSON.stringify(v)}`);
          }
        }
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

/** Normalize a single NDJSON object emitted by `dsh --profile headless --json`. */
export function normalizeDshJsonEvent(raw: Readonly<Record<string, unknown>>): NormalizedEvent | null {
  const evType = String(raw.type ?? "");
  if (evType === "session") {
    const sid = String(raw.sessionId ?? "");
    return {
      kind: "thought",
      summary: `dsh session started: ${sid}`,
      data: { native_session_id: sid, cwd: String(raw.cwd ?? "") },
      tokens: 0,
      costUsd: 0,
    };
  }
  if (evType === "thinking") {
    const txt = redactText(String(raw.text ?? ""));
    if (!txt) return null;
    return { kind: "thought", summary: txt.slice(0, 240), data: {}, tokens: 0, costUsd: 0 };
  }
  if (evType === "tool_call") {
    const name = String(raw.tool ?? raw.name ?? raw.toolName ?? "tool");
    const kind: NormalizedEventKind = ["write", "edit", "patch", "write_file"].includes(name)
      ? "file_edit"
      : ["bash", "pwsh", "shell"].includes(name)
        ? "command"
        : "tool_call";
    return {
      kind,
      summary: `tool_call: ${name}`,
      data: { tool: name, call_id: String(raw.callId ?? "") },
      tokens: 0,
      costUsd: 0,
    };
  }
  if (evType === "tool_result") {
    const name = String(raw.tool ?? raw.name ?? raw.toolName ?? raw.callId ?? "tool");
    const isErr = Boolean(raw.isError || raw.status === "error" || raw.status === "failed");
    return {
      kind: "tool_call",
      summary: `tool_result: ${name}${isErr ? " (error)" : ""}`,
      data: { tool: name, call_id: String(raw.callId ?? ""), is_error: isErr },
      tokens: 0,
      costUsd: 0,
    };
  }
  if (evType === "status" && raw.phase === "step_end" && typeof raw.usage === "object" && raw.usage !== null) {
    const usage = raw.usage as Record<string, unknown>;
    const totalTokens = Number(usage.totalTokens ?? 0);
    return {
      kind: "usage",
      summary: `step usage: ${totalTokens} tokens`,
      tokens: totalTokens,
      costUsd: 0,
      data: {
        input_tokens: Number(usage.inputTokens ?? 0),
        output_tokens: Number(usage.outputTokens ?? 0),
      },
    };
  }
  if (evType === "final") {
    const reason = raw.reason as Record<string, unknown> | undefined;
    if (reason && reason.kind === "error") {
      const errMsg = redactText(JSON.stringify(reason.error ?? {}));
      return { kind: "error", summary: errMsg.slice(0, 300), data: {}, tokens: 0, costUsd: 0 };
    }
    const text = redactText(String(raw.text ?? ""));
    return {
      kind: "done",
      summary: text.slice(0, 300) || "dsh turn completed",
      data: { native_session_id: String(raw.sessionId ?? "") },
      tokens: 0,
      costUsd: 0,
    };
  }
  return null;
}

export class DeepSeekHarnessAdapter implements HarnessAdapter {
  private readonly slot: HarnessCliSlot;
  private readonly activeProcs = new Map<string, ChildProcess>();

  constructor(slot: HarnessCliSlot) {
    this.slot = slot;
  }

  get capabilities(): AdapterCapabilities {
    return {
      supportsResume: true,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: true,
    };
  }

  /** Build the CLI arguments for a headless turn (exposed for deterministic unit tests). */
  buildCliArgs(ctx: WakeupContextPack, patchPath: string): string[] {
    const isIncremental = Boolean(ctx.nativeSessionId);
    const args: string[] = [
      "--profile",
      "headless",
      "--patch",
      patchPath,
      "--json",
      "--permission-mode",
      "workspace-write",
      "--approval-policy",
      "never",
      ...this.slot.extra_args,
    ];
    if (ctx.nativeSessionId) {
      args.push("--session-id", ctx.nativeSessionId);
    }
    args.push(renderWakeupPrompt(ctx, isIncremental));
    return args;
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ...resolveSecretEnvRefs(this.slot.env_refs),
    };
    const useApiKey = Boolean(env.DEEPSEEK_API_KEY);

    const patchYaml = buildDshPatchYaml({
      model: this.slot.model,
      useApiKeyProvider: useApiKey,
      mcpEndpoint,
      turnToken: ctx.turnToken,
      provider: this.slot.provider ?? null,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      enabledHostPlugins: policy.enabledHostPlugins,
      disabledHostPlugins: policy.disabledHostPlugins,
      sourceEnv: env,
    });

    const patchPath = path.resolve(
      path.dirname(worktree),
      `.dsh_patch_${randomUUID().replace(/-/g, "").slice(0, 10)}.yml`,
    );
    fs.mkdirSync(path.dirname(patchPath), { recursive: true });
    fs.writeFileSync(patchPath, patchYaml, "utf8");

    const args = this.buildCliArgs(ctx, patchPath);
    const spec = resolvePortableSpawn(this.slot.command, args);
    const child = spawn(spec.command, [...spec.args], {
      cwd: worktree,
      env: { ...env, ...spec.envOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.activeProcs.set(ctx.turnToken, child);

    const stderrChunks: Buffer[] = [];
    child.stderr?.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

    let sawTerminal = false;
    try {
      if (child.stdout) {
        const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
        for await (const rawLine of rl) {
          const trimmed = rawLine.trim();
          if (!trimmed) continue;
          let parsed: unknown;
          try {
            parsed = JSON.parse(trimmed);
          } catch {
            continue;
          }
          if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            const ev = normalizeDshJsonEvent(parsed as Record<string, unknown>);
            if (ev) {
              if (ev.kind === "done" || ev.kind === "error") {
                sawTerminal = true;
              }
              yield ev;
            }
          }
        }
      }

      const exitCode = await new Promise<number>((resolve) => {
        if (child.exitCode !== null) {
          resolve(child.exitCode);
          return;
        }
        child.once("close", (code) => resolve(code ?? -1));
        child.once("error", () => resolve(-1));
      });

      if (!sawTerminal) {
        if (exitCode === 0) {
          yield { kind: "done", summary: "dsh exited cleanly", data: {}, tokens: 0, costUsd: 0 };
        } else {
          const errTxt = redactText(Buffer.concat(stderrChunks).toString("utf8").trim());
          yield {
            kind: "error",
            summary: `dsh exited with code ${exitCode}: ${errTxt.slice(0, 240)}`,
            data: {},
            tokens: 0,
            costUsd: 0,
          };
        }
      }
    } finally {
      this.activeProcs.delete(ctx.turnToken);
      if (child.exitCode === null) {
        child.kill();
      }
      try {
        fs.unlinkSync(patchPath);
      } catch {
        // Ignore cleanup ENOENT.
      }
    }
  }

  async cancel(runToken: string): Promise<void> {
    const proc = this.activeProcs.get(runToken);
    if (proc && proc.exitCode === null) {
      proc.kill();
    }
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
      }, 10_000);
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
