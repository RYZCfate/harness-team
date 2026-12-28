import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  ClaudeCodeAdapter,
  buildAdapterForSlot,
  buildClaudeExecArgs,
  buildClaudeMcpConfigJson,
  buildClaudeSettingsJson,
  collectModelCatalog,
  discoverPreferredHostSlot,
  evaluateClaudePreToolUse,
  normalizeClaudeJsonEvent,
  renderClaudePreToolUseHookScript,
} from "../../src/adapters/index.js";
import {
  HarnessCliSlotSchema,
  discoverClaudeExecutable,
  resolvePortableSpawn,
  unwrapNodeCmdShim,
  type NormalizedEvent,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../../src/domain/index.js";
import { isSupportedNodeVersion } from "../../src/cli/doctor.js";
import { detectProjectVerificationCommand, discoverHostInventory } from "../../src/runtime/index.js";
import { materializeDynamicSlots } from "../../src/runtime/slot-resolver.js";

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

function samplePolicy(worktreeRoot: string, writeScope: string[] = ["src/auth/**"]): SecurityPolicy {
  return {
    worktreeRoot,
    writeScope,
    readContracts: [],
    frozenPaths: ["tests/**", ".ai_team/**"],
    disableNativeSubagents: true,
    turnTimeoutSeconds: 60,
    reasoningEffort: "high",
    extraMcpServers: [
      {
        server_id: "context7",
        transport: "stdio",
        command: "npx",
        args: ["-y", "@upstash/context7-mcp"],
        url: null,
        env_refs: {},
        header_refs: {},
        cwd: null,
        description: "Docs MCP",
      },
    ],
    enabledHostPlugins: ["superpowers@official", "harness-team@harness-team"],
    disabledHostPlugins: [],
    requiredToolPrefixes: [],
  };
}

function sampleWakeupCtx(overrides?: Partial<WakeupContextPack>): WakeupContextPack {
  return {
    runId: "run-cc-1",
    goal: "Harden auth login validation",
    agentId: "dev-auth-1",
    role: "developer",
    roleTitle: "",
    roleInstructions: "",
    moduleId: "auth",
    turnToken: "tok-secret-123",
    nativeSessionId: null,
    writeScope: ["src/auth/**"],
    readContracts: ["contracts/api.md"],
    frozenPaths: ["tests/**"],
    equippedMcpServers: [],
    equippedSkills: [],
    requiredToolPrefixes: [],
    integrationRevId: 1,
    integrationSha: "abc1234",
    contractEpoch: 1,
    contractEpochChanged: false,
    handoffNotes: "",
    unreadMessages: [],
    threadHistories: [],
    activeTickets: [],
    lastFailureLogTail: "",
    humanDirective: "",
    ...overrides,
  };
}

describe("Claude Code official CLI adapter, PreToolUse ScopeGuard hook, catalog & plugin bundle", () => {
  it("discovers Claude Code executable across Windows and POSIX without hardcoded paths", () => {
    const winFound = discoverClaudeExecutable({
      platform: "win32",
      env: { APPDATA: "C:\\Users\\Dev\\AppData\\Roaming", PATH: "" },
      homeDir: "C:\\Users\\Dev",
      existsSync: (p) => p.endsWith("npm\\claude.cmd"),
    });
    expect(winFound).toBe("C:\\Users\\Dev\\AppData\\Roaming\\npm\\claude.cmd");

    const envFound = discoverClaudeExecutable({
      platform: "linux",
      env: { CLAUDE_BIN: "/custom/bin/claude", PATH: "" },
      homeDir: "/home/dev",
      existsSync: (p) => p === "/custom/bin/claude",
    });
    expect(envFound).toBe("/custom/bin/claude");
  });

  it("builds official stream-json CLI args, MCP config JSON, and PreToolUse settings JSON", () => {
    const turn1Args = buildClaudeExecArgs({
      model: "claude-sonnet-4-6",
      mcpConfigPath: "/tmp/mcp.json",
      settingsPath: "/tmp/settings.json",
      permissionMode: "dontAsk",
      appendSystemPrompt: "STATIC ROLE PROMPT",
      reasoningEffort: "high",
      disableNativeSubagents: true,
    });
    expect(turn1Args).toContain("-p");
    expect(turn1Args).toContain("--output-format");
    expect(turn1Args).toContain("stream-json");
    expect(turn1Args).toContain("--strict-mcp-config");
    expect(turn1Args).toContain("--append-system-prompt");
    expect(turn1Args).toContain("--effort");
    expect(turn1Args).toContain("high");
    expect(turn1Args).toContain("--disallowedTools");
    expect(turn1Args).toContain("Agent,Task");

    // Resumed turn uses --resume and omits --append-system-prompt to preserve Anthropic prompt cache
    const turn2Args = buildClaudeExecArgs({
      model: "claude-sonnet-4-6",
      mcpConfigPath: "/tmp/mcp.json",
      permissionMode: "plan",
      resumeSessionId: "sess-claude-99",
      appendSystemPrompt: "SHOULD_NOT_BE_SENT",
    });
    expect(turn2Args).toContain("--resume");
    expect(turn2Args).toContain("sess-claude-99");
    expect(turn2Args).not.toContain("--append-system-prompt");

    const mcpJson = buildClaudeMcpConfigJson({
      mcpEndpoint: "http://127.0.0.1:41000/mcp",
      turnToken: "tok-1",
      extraMcpServers: samplePolicy("/repo").extraMcpServers,
    }) as { mcpServers: Record<string, Record<string, unknown>> };
    expect(mcpJson.mcpServers.ai_team?.type).toBe("http");
    expect((mcpJson.mcpServers.ai_team?.headers as Record<string, string>)?.Authorization).toBe(
      "Bearer tok-1",
    );
    expect(mcpJson.mcpServers.context7?.type).toBe("stdio");

    const settings = buildClaudeSettingsJson({
      nodeExecPath: process.execPath,
      hookScriptPath: "/tmp/guard.mjs",
      enabledHostPlugins: ["superpowers@official", "harness-team@harness-team"],
    }) as { hooks: { PreToolUse: unknown[] }; enabledPlugins: Record<string, boolean> };
    expect(settings.hooks.PreToolUse).toHaveLength(1);
    expect(settings.enabledPlugins["superpowers@official"]).toBe(true);
    expect(settings.enabledPlugins["harness-team@harness-team"]).toBeUndefined();
  });

  it("enforces PreToolUse ScopeGuard (both pure evaluator and live standalone hook script)", () => {
    const wt = makeTmpDir("cc-guard-wt-");
    const policy = samplePolicy(wt, ["src/auth/**"]);

    // Allowed in-scope edit & safe bash command
    expect(
      evaluateClaudePreToolUse(
        { tool_name: "Edit", tool_input: { file_path: path.join(wt, "src/auth/login.js") } },
        policy,
      ),
    ).toBeNull();
    expect(
      evaluateClaudePreToolUse({ tool_name: "Bash", tool_input: { command: "pnpm test" } }, policy),
    ).toBeNull();

    // Denied: out-of-scope file, frozen tests/, and forbidden git write command
    const outScope = evaluateClaudePreToolUse(
      { tool_name: "Write", tool_input: { file_path: "src/billing/invoice.js" } },
      policy,
    );
    expect(outScope?.hookSpecificOutput.permissionDecision).toBe("deny");

    const frozenTest = evaluateClaudePreToolUse(
      { tool_name: "Edit", tool_input: { file_path: "tests/app.test.mjs" } },
      policy,
    );
    expect(frozenTest?.hookSpecificOutput.permissionDecision).toBe("deny");

    const gitPush = evaluateClaudePreToolUse(
      { tool_name: "Bash", tool_input: { command: "git push origin main" } },
      policy,
    );
    expect(gitPush?.hookSpecificOutput.permissionDecision).toBe("deny");

    // Execute generated standalone hook script with real stdin JSON
    const scriptPath = path.join(wt, "hook.mjs");
    fs.writeFileSync(scriptPath, renderClaudePreToolUseHookScript(policy), "utf8");

    const blockedRun = spawnSync(process.execPath, [scriptPath], {
      input: JSON.stringify({
        tool_name: "Write",
        tool_input: { file_path: "src/billing/hack.js" },
      }),
      encoding: "utf8",
    });
    expect(blockedRun.status).toBe(0);
    const outJson = JSON.parse(blockedRun.stdout) as {
      hookSpecificOutput: { permissionDecision: string };
    };
    expect(outJson.hookSpecificOutput.permissionDecision).toBe("deny");

    const okRun = spawnSync(process.execPath, [scriptPath], {
      input: JSON.stringify({
        tool_name: "Edit",
        tool_input: { file_path: path.join(wt, "src/auth/login.js") },
      }),
      encoding: "utf8",
    });
    expect(okRun.status).toBe(0);
    expect(okRun.stdout.trim()).toBe("");

    // Fault injection: malformed stdin JSON never crashes hook
    const badRun = spawnSync(process.execPath, [scriptPath], {
      input: "{not-json",
      encoding: "utf8",
    });
    expect(badRun.status).toBe(0);
  });

  it("normalizes Claude stream-json events with accurate Anthropic cache_read_input_tokens and cost", () => {
    const sys = normalizeClaudeJsonEvent(
      { type: "system", subtype: "init", session_id: "cc-sess-1" },
      "fallback",
      "claude-sonnet-4-6",
    );
    expect(sys.sessionId).toBe("cc-sess-1");

    const asst = normalizeClaudeJsonEvent(
      {
        type: "assistant",
        session_id: "cc-sess-1",
        message: {
          content: [
            { type: "thinking", thinking: "Inspecting auth module" },
            { type: "tool_use", id: "tu-1", name: "mcp__ai_team__run_verification", input: {} },
          ],
        },
      },
      "cc-sess-1",
      "claude-sonnet-4-6",
    );
    expect(asst.events.map((e) => e.kind)).toEqual(["thought", "tool_call"]);

    // Anthropic reports input_tokens as uncached-only; cache_read_input_tokens must NOT be clamped!
    const res = normalizeClaudeJsonEvent(
      {
        type: "result",
        subtype: "success",
        session_id: "cc-sess-1",
        total_cost_usd: 0.0185,
        usage: {
          input_tokens: 200,
          cache_read_input_tokens: 4500,
          cache_creation_input_tokens: 300,
          output_tokens: 400,
        },
        result: "Submitted verified auth changes",
      },
      "cc-sess-1",
      "claude-sonnet-4-6",
    );
    const usageEv = res.events.find((e) => e.kind === "usage")!;
    expect(usageEv.data.input_tokens).toBe(5000);
    expect(usageEv.data.cached_input_tokens).toBe(4500);
    expect(usageEv.data.output_tokens).toBe(400);
    expect(usageEv.tokens).toBe(5400);
    expect(usageEv.costUsd).toBeCloseTo(0.0185, 5);
    expect(res.events.some((e) => e.kind === "done")).toBe(true);

    // Error result event
    const errRes = normalizeClaudeJsonEvent(
      { type: "result", is_error: true, result: "Rate limited" },
      "cc-sess-1",
      "claude-sonnet-4-6",
    );
    expect(errRes.events.some((e) => e.kind === "error")).toBe(true);
  });

  it("streams real subprocess turns, persists --resume session_id, and supports dynamic slot & catalog discovery", async () => {
    const dir = makeTmpDir("cc-subproc-");
    const fakeBin = path.join(dir, "fake-claude.mjs");
    fs.writeFileSync(
      fakeBin,
      [
        'const args = process.argv.slice(2);',
        'const isResume = args.includes("--resume");',
        'console.log(JSON.stringify({ type: "system", subtype: "init", session_id: "cc-live-42" }));',
        'console.log(JSON.stringify({ type: "assistant", session_id: "cc-live-42", message: { content: [{ type: "text", text: isResume ? "RESUMED_OK" : "FIRST_TURN_OK" }] } }));',
        'console.log(JSON.stringify({ type: "result", subtype: "success", session_id: "cc-live-42", total_cost_usd: 0.004, usage: { input_tokens: 100, cache_read_input_tokens: 900, output_tokens: 50 }, result: "done" }));',
      ].join("\n"),
      "utf8",
    );

    const slot = HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: "claude:anthropic/sonnet",
      harness_type: "claude_code",
      command: process.execPath,
      model: "sonnet",
      extra_args: [],
    });
    // Use a wrapper script as command via extra_args isn't placed first, so create a tiny .cmd/.sh or override slot directly:
    const adapter = new ClaudeCodeAdapter({
      ...slot,
      command: process.execPath,
      extra_args: [],
    });
    // Verify router constructs ClaudeCodeAdapter for claude_code slots
    const routed = buildAdapterForSlot(slot, {
      callTool: async () => ({ ok: true, code: "OK", data: {}, directive: "CONTINUE" }),
    });
    expect(routed).toBeInstanceOf(ClaudeCodeAdapter);

    // Spawn a real fake claude script via OS wrapper (cmd on Windows, sh on POSIX)
    const wrapperPath =
      process.platform === "win32"
        ? path.join(dir, "fake-claude.cmd")
        : path.join(dir, "fake-claude.sh");
    if (process.platform === "win32") {
      fs.writeFileSync(wrapperPath, `@echo off\r\n"${process.execPath}" "${fakeBin}" %*\r\n`, "utf8");
    } else {
      fs.writeFileSync(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${fakeBin}" "$@"\n`, "utf8");
      fs.chmodSync(wrapperPath, 0o755);
    }

    const liveAdapter = new ClaudeCodeAdapter({ ...slot, command: wrapperPath });
    const ctx = sampleWakeupCtx();
    const policy = samplePolicy(dir);

    const turn1Events: NormalizedEvent[] = [];
    for await (const ev of liveAdapter.startTurn(ctx, dir, "http://127.0.0.1:1/mcp", policy)) {
      turn1Events.push(ev);
    }
    expect(liveAdapter.getSessionId("run-cc-1", "dev-auth-1")).toBe("cc-live-42");
    expect(turn1Events.some((e) => e.summary.includes("FIRST_TURN_OK"))).toBe(true);
    expect(turn1Events.find((e) => e.kind === "usage")?.data.cached_input_tokens).toBe(900);

    const turn2Events: NormalizedEvent[] = [];
    for await (const ev of liveAdapter.startTurn(ctx, dir, "http://127.0.0.1:1/mcp", policy)) {
      turn2Events.push(ev);
    }
    expect(turn2Events.some((e) => e.summary.includes("RESUMED_OK"))).toBe(true);

    // Verify dynamic slot materialization + runnable catalog + host plugin discovery
    const materialized = materializeDynamicSlots(
      [],
      new Set(["claude-code-local", "claude:anthropic/claude-sonnet-4-6"]),
    );
    expect(materialized.get("claude-code-local")?.kind).toBe("harness_cli");
    expect(materialized.get("claude:anthropic/claude-sonnet-4-6")?.kind).toBe("harness_cli");

    const fakeHome = makeTmpDir("cc-home-");
    fs.mkdirSync(path.join(fakeHome, ".claude", "plugins"), { recursive: true });
    fs.writeFileSync(
      path.join(fakeHome, ".claude", "settings.json"),
      JSON.stringify({
        model: "claude-sonnet-4-6",
        enabledPlugins: { "context7@claude-official": true },
      }),
      "utf8",
    );
    const catalog = await collectModelCatalog({ slots: [], homeDir: fakeHome, sourceEnv: {} });
    const ccEntry = catalog.entries.find((e) => e.slot_id === "claude:anthropic/claude-sonnet-4-6");
    expect(ccEntry?.runnable).toBe(true);
    expect(discoverPreferredHostSlot("claude_code", { homeDir: fakeHome, sourceEnv: {} })?.platform).toBe(
      "claude_code",
    );

    const inv = discoverHostInventory({ homeDir: fakeHome });
    expect(inv.plugins.some((p) => p.pluginId === "context7@claude-official" && p.source === "claude")).toBe(
      true,
    );
    expect(adapter.capabilities.supportsPermissionHook).toBe(true);
  });

  it("emits valid official Claude Code plugin marketplace bundle under ts/dist/claude-marketplace/", () => {
    const mktDir = path.resolve(process.cwd(), "dist", "claude-marketplace");
    const mktJsonPath = path.join(mktDir, ".claude-plugin", "marketplace.json");
    const pluginRoot = path.join(mktDir, "plugins", "claude-code");
    const pluginJsonPath = path.join(pluginRoot, ".claude-plugin", "plugin.json");
    const mcpJsonPath = path.join(pluginRoot, ".mcp.json");
    const skillPath = path.join(pluginRoot, "skills", "harness-team", "SKILL.md");
    const serverPath = path.join(pluginRoot, "server", "claude-mcp.mjs");

    expect(fs.existsSync(mktJsonPath)).toBe(true);
    expect(fs.existsSync(pluginJsonPath)).toBe(true);
    expect(fs.existsSync(mcpJsonPath)).toBe(true);
    expect(fs.existsSync(skillPath)).toBe(true);
    expect(fs.existsSync(serverPath)).toBe(true);

    const mcpDoc = JSON.parse(fs.readFileSync(mcpJsonPath, "utf8")) as {
      mcpServers: Record<string, { args: string[] }>;
    };
    expect(mcpDoc.mcpServers["harness-team"]?.args[0]).toContain("${CLAUDE_PLUGIN_ROOT}");

    // Regression: bundled claude-mcp.mjs must respond ONCE per JSON-RPC request (no double-start!)
    const probeInput = [
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    ].join("\n") + "\n";
    const probeCfg = makeTmpDir("cc-bundle-cfg-");
    const run = spawnSync(process.execPath, [serverPath], {
      cwd: pluginRoot,
      env: { ...process.env, AI_TEAM_CONFIG_DIR: probeCfg },
      input: probeInput,
      encoding: "utf8",
      timeout: 8000,
    });
    expect(run.status).toBe(0);
    const lines = run.stdout.trim().split(/\r?\n/).filter(Boolean);
    expect(lines).toHaveLength(2);
    const listResp = JSON.parse(lines[1]!) as { result?: { tools?: unknown[] } };
    expect(listResp.result?.tools?.length).toBe(14);
  });

  it("unwraps Windows npm .cmd shims (bypassing cmd.exe), guards MultiEdit in hook, and falls back verify-detector from pnpm to npm when pnpm is absent", () => {
    const dir = makeTmpDir("cc-portability-");
    const cliJs = path.join(dir, "node_modules", "@anthropic-ai", "claude-code", "cli.js");
    fs.mkdirSync(path.dirname(cliJs), { recursive: true });
    fs.writeFileSync(cliJs, "console.log('ok');\n", "utf8");
    const cmdShim = path.join(dir, "claude.cmd");
    fs.writeFileSync(
      cmdShim,
      `@ECHO off\r\n"%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n`,
      "utf8",
    );

    const unwrapped = unwrapNodeCmdShim(cmdShim, { nodeExecPath: "C:\\node\\node.exe" });
    expect(unwrapped?.command).toBe("C:\\node\\node.exe");
    expect(unwrapped?.prefixArgs).toEqual([path.resolve(cliJs)]);

    const spec = resolvePortableSpawn(cmdShim, ["--append-system-prompt", "Line 1\nLine 2 %PATH%"], {
      platform: "win32",
      execPath: "C:\\node\\node.exe",
    });
    expect(spec.command).toBe("C:\\node\\node.exe");
    expect(spec.windowsVerbatimArguments).toBe(false);
    expect(spec.args[2]).toContain("Line 1\nLine 2 %PATH%");

    // MultiEdit edits[] out-of-scope check in generated PreToolUse hook script
    const policy = samplePolicy(dir, ["src/auth/**"]);
    const hookScript = path.join(dir, "multi-hook.mjs");
    fs.writeFileSync(hookScript, renderClaudePreToolUseHookScript(policy), "utf8");
    const multiRun = spawnSync(process.execPath, [hookScript], {
      input: JSON.stringify({
        tool_name: "MultiEdit",
        tool_input: {
          edits: [
            { file_path: path.join(dir, "src/auth/ok.js") },
            { file_path: path.join(dir, "src/billing/bad.js") },
          ],
        },
      }),
      encoding: "utf8",
    });
    expect(multiRun.status).toBe(0);
    expect(JSON.parse(multiRun.stdout).hookSpecificOutput.permissionDecision).toBe("deny");

    // verify-detector must NOT choose pnpm when pnpm is absent from PATH
    const repoDir = makeTmpDir("verify-no-pnpm-");
    fs.writeFileSync(path.join(repoDir, "package.json"), JSON.stringify({ scripts: { test: "vitest run" } }), "utf8");
    fs.writeFileSync(path.join(repoDir, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n", "utf8");
    const det = detectProjectVerificationCommand(repoDir, { env: { PATH: "" } });
    expect(det?.command[0]).toMatch(/^npm(\.cmd)?$/);

    // Node 22.13+ LTS & 24+ version support check
    expect(isSupportedNodeVersion("20.18.0")).toBe(false);
    expect(isSupportedNodeVersion("22.12.9")).toBe(false);
    expect(isSupportedNodeVersion("22.13.0")).toBe(true);
    expect(isSupportedNodeVersion("22.15.1")).toBe(true);
    expect(isSupportedNodeVersion("24.0.0")).toBe(true);
  });
});
