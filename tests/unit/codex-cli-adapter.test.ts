import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  CodexCliAdapter,
  buildCodexExecArgs,
  collectModelCatalog,
} from "../../src/adapters/index.js";
import {
  HarnessCliSlotSchema,
  TeamProfileSchema,
  discoverCodexExecutable,
  resolveLoadoutForAgent,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../../src/domain/index.js";
import { discoverHostInventory } from "../../src/runtime/index.js";

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("discoverCodexExecutable & Codex models_cache catalog", () => {
  it("discovers CODEX_CLI_PATH from ~/.codex/config.toml and parses visible models_cache.json", async () => {
    const home = makeTmpDir("codex-home-");
    const codexDir = path.join(home, ".codex");
    fs.mkdirSync(codexDir, { recursive: true });
    const fakeBin = path.join(home, "codex.exe");
    fs.writeFileSync(fakeBin, "");
    fs.writeFileSync(
      path.join(codexDir, "config.toml"),
      `model = "gpt-5.4"\nCODEX_CLI_PATH = '${fakeBin}'\n`,
      "utf8",
    );
    fs.writeFileSync(
      path.join(codexDir, "models_cache.json"),
      JSON.stringify({
        models: [
          { slug: "gpt-hidden", display_name: "Hidden", visibility: "hide" },
          { slug: "gpt-5.4-codex", display_name: "GPT-5.4 Codex", visibility: "list" },
        ],
      }),
      "utf8",
    );

    const found = discoverCodexExecutable({
      platform: "win32",
      homeDir: home,
      env: {},
    });
    expect(found).toBe(fakeBin);

    // Double-quoted TOML escaped path + macOS ChatGPT.app + Linux ~/.local/bin portability
    const dqEscaped = fakeBin.replace(/\\/g, "\\\\");
    fs.writeFileSync(
      path.join(codexDir, "config.toml"),
      `model = "gpt-5.4"\nCODEX_CLI_PATH = "${dqEscaped}"\n`,
      "utf8",
    );
    expect(discoverCodexExecutable({ platform: "win32", homeDir: home, env: {} })).toBe(fakeBin);
    expect(
      discoverCodexExecutable({
        platform: "darwin",
        homeDir: "/Users/dev",
        env: {},
        existsSync: (p) => p === "/Applications/ChatGPT.app/Contents/Resources/codex",
      }),
    ).toBe("/Applications/ChatGPT.app/Contents/Resources/codex");
    expect(
      discoverCodexExecutable({
        platform: "linux",
        homeDir: "/home/dev",
        env: {},
        existsSync: (p) => p.replace(/\\/g, "/") === "/home/dev/.local/bin/codex",
      })?.replace(/\\/g, "/"),
    ).toBe("/home/dev/.local/bin/codex");

    const snap = await collectModelCatalog({ slots: [], homeDir: home });
    const slugs = snap.entries.map((e) => e.model_id);
    expect(slugs).toContain("gpt-5.4");
    expect(slugs).toContain("gpt-5.4-codex");
    expect(slugs).not.toContain("gpt-hidden");
    expect(snap.entries.every((e) => e.platform !== "codex_cli" || e.runnable)).toBe(true);

    // Per-module loadout overlay merges base dev loadout + module:<id> plugins/MCP/Skills
    const prof = TeamProfileSchema.parse({
      roles: { dev_per_module: 1, module_overrides: { frontend: 2 } },
      role_loadouts: {
        dev: { skills: ["base-skill"], mcp_servers: ["git-mcp"], enabled_plugins: ["github@openai-curated-remote"] },
        "module:frontend": { skills: ["ui-skill"], mcp_servers: ["playwright"], enabled_plugins: ["visualize@openai-curated-remote"] },
      },
    });
    const resolved = resolveLoadoutForAgent(prof, "dev-frontend-1", "developer", "frontend");
    expect(resolved.loadout.skills).toEqual(["base-skill", "ui-skill"]);
    expect(resolved.loadout.mcp_servers).toEqual(["git-mcp", "playwright"]);
    expect(resolved.loadout.enabled_plugins).toEqual([
      "github@openai-curated-remote",
      "visualize@openai-curated-remote",
    ]);

    // Host inventory discovers installed Codex plugins
    fs.appendFileSync(
      path.join(codexDir, "config.toml"),
      '\n[plugins."documents@openai-primary-runtime"]\nenabled = true\n',
    );
    const inv = discoverHostInventory({ homeDir: home });
    expect(inv.plugins.some((p) => p.pluginId === "documents@openai-primary-runtime")).toBe(true);
  });

  it("builds isolated codex exec and resume args with --no-subagents and MCP injection", () => {
    const first = buildCodexExecArgs({
      model: "gpt-5.4",
      worktree: "/tmp/wt",
      mcpEndpoint: "http://127.0.0.1:41234/mcp",
      turnToken: "tok_123",
      sandboxMode: "workspace-write",
    });
    expect(first[0]).toBe("exec");
    expect(first).toContain("--json");
    expect(first).toContain("--no-subagents");
    expect(first).toContain("--ignore-user-config");
    expect(first).toContain("-s");
    expect(first).toContain("workspace-write");
    expect(first.some((a) => a.includes("mcp_servers.ai_team.url="))).toBe(true);
    expect(first.at(-1)).toBe("-");

    const resumed = buildCodexExecArgs({
      model: "gpt-5.4",
      worktree: "/tmp/wt",
      mcpEndpoint: "http://127.0.0.1:41234/mcp",
      turnToken: "tok_456",
      sandboxMode: "read-only",
      resumeSessionId: "thread-abc",
    });
    expect(resumed.slice(0, 2)).toEqual(["exec", "resume"]);
    expect(resumed).toContain("thread-abc");
    expect(resumed).not.toContain("--no-subagents");
  });
});

describe("CodexCliAdapter subprocess lifecycle & fault injection", () => {
  const baseCtx: WakeupContextPack = {
    runId: "run-1",
    goal: "Implement auth module",
    agentId: "dev_auth",
    role: "dev",
    roleTitle: "Developer",
    roleInstructions: "",
    moduleId: "auth",
    turnToken: "turn-tok-1",
    nativeSessionId: null,
    writeScope: ["src/auth/**"],
    readContracts: [],
    frozenPaths: [],
    equippedMcpServers: [],
    equippedSkills: [],
    requiredToolPrefixes: [],
    integrationRevId: 0,
    integrationSha: "0000000",
    contractEpoch: 1,
    contractEpochChanged: false,
    handoffNotes: "",
    unreadMessages: [],
    threadHistories: [],
    activeTickets: [],
    lastFailureLogTail: "",
    humanDirective: "",
  };
  const makePolicy = (worktreeRoot: string): SecurityPolicy => ({
    worktreeRoot,
    writeScope: ["src/auth/**"],
    readContracts: [],
    frozenPaths: [],
    disableNativeSubagents: true,
    turnTimeoutSeconds: 60,
    extraMcpServers: [],
    enabledHostPlugins: [],
    disabledHostPlugins: [],
    requiredToolPrefixes: [],
  });

  it("parses JSONL events, persists thread_id, and uses `exec resume` on subsequent turns", async () => {
    const dir = makeTmpDir("codex-fake-");
    const fakeScript = path.join(dir, "fake-codex.mjs");
    fs.writeFileSync(
      fakeScript,
      `
let stdinText = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) stdinText += chunk;
const isResume = process.argv.includes("resume");
console.log(JSON.stringify({ type: "thread.started", thread_id: "thr_999" }));
console.log(JSON.stringify({
  type: "item.completed",
  item: { type: "agent_message", text: (isResume ? "RESUMED:" : "FIRST:") + stdinText.slice(0, 24) }
}));
console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 10, output_tokens: 5 } }));
`,
      "utf8",
    );

    const slot = HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: "codex-fake",
      harness_type: "codex_cli",
      command: process.execPath,
      model: "gpt-5.4",
      extra_args: [],
    });
    // Pass script path via wrapper: use node as command and inject fakeScript before exec via custom slot
    const wrapperCmd =
      process.platform === "win32" ? path.join(dir, "fake-codex.cmd") : path.join(dir, "fake-codex.sh");
    if (process.platform === "win32") {
      fs.writeFileSync(wrapperCmd, `@echo off\r\n"${process.execPath}" "${fakeScript}" %*\r\n`, "utf8");
    } else {
      fs.writeFileSync(wrapperCmd, `#!/bin/sh\nexec "${process.execPath}" "${fakeScript}" "$@"\n`, { mode: 0o755 });
    }

    const adapter = new CodexCliAdapter({ ...slot, command: wrapperCmd });
    const ev1 = [];
    for await (const e of adapter.startTurn(baseCtx, dir, "http://127.0.0.1:40000/mcp", makePolicy(dir))) {
      ev1.push(e);
    }
    expect(adapter.getSessionId("run-1", "dev_auth")).toBe("thr_999");
    expect(ev1.some((e) => e.kind === "thought" && e.summary.startsWith("FIRST:"))).toBe(true);
    expect(ev1.some((e) => e.kind === "usage" && e.tokens === 15)).toBe(true);

    const ev2 = [];
    for await (const e of adapter.startTurn({ ...baseCtx, turnToken: "turn-tok-2" }, dir, "http://127.0.0.1:40000/mcp", makePolicy(dir))) {
      ev2.push(e);
    }
    expect(ev2.some((e) => e.kind === "thought" && e.summary.startsWith("RESUMED:"))).toBe(true);
  });

  it("fault injection: emits redacted CODEX_EXIT_NONZERO on failing CLI and CODEX_SPAWN_ERROR on missing binary", async () => {
    const dir = makeTmpDir("codex-fail-");
    const failScript = path.join(dir, "fail-codex.mjs");
    fs.writeFileSync(
      failScript,
      `process.stderr.write("auth failed sk-secret1234567890abcdef\\n"); process.exit(2);\n`,
      "utf8",
    );
    const wrapperCmd =
      process.platform === "win32" ? path.join(dir, "fail-codex.cmd") : path.join(dir, "fail-codex.sh");
    if (process.platform === "win32") {
      fs.writeFileSync(wrapperCmd, `@echo off\r\n"${process.execPath}" "${failScript}" %*\r\n`, "utf8");
    } else {
      fs.writeFileSync(wrapperCmd, `#!/bin/sh\nexec "${process.execPath}" "${failScript}" "$@"\n`, { mode: 0o755 });
    }

    const slot = HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: "codex-fail",
      harness_type: "codex_cli",
      command: wrapperCmd,
      model: "gpt-5.4",
    });
    const adapter = new CodexCliAdapter(slot);
    const evs = [];
    for await (const e of adapter.startTurn(baseCtx, dir, "http://127.0.0.1:1/mcp", makePolicy(dir))) {
      evs.push(e);
    }
    const errEv = evs.find((e) => e.kind === "error");
    expect(errEv?.data.errorCode).toBe("CODEX_EXIT_NONZERO");
    expect(errEv?.summary).not.toContain("sk-secret1234567890abcdef");

    const missingAdapter = new CodexCliAdapter({ ...slot, command: path.join(dir, "does-not-exist.exe") });
    const missingEvs = [];
    for await (const e of missingAdapter.startTurn(baseCtx, dir, "http://127.0.0.1:1/mcp", makePolicy(dir))) {
      missingEvs.push(e);
    }
    expect(missingEvs.some((e) => e.data.errorCode === "CODEX_SPAWN_ERROR")).toBe(true);
  });
});
