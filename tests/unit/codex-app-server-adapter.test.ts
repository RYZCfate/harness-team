import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  CodexAppServerAdapter,
  evaluateCommandApproval,
  evaluateFileChangeApproval,
} from "../../src/adapters/index.js";
import {
  HarnessCliSlotSchema,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../../src/domain/index.js";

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

describe("Codex pre-execution approval guards (unit)", () => {
  const policy: SecurityPolicy = {
    worktreeRoot: "/repo/.ai_team/wt/dev_auth",
    writeScope: ["src/auth/**"],
    readContracts: ["src/shared/**"],
    frozenPaths: ["tests/**"],
    disableNativeSubagents: true,
    turnTimeoutSeconds: 60,
    extraMcpServers: [],
    enabledHostPlugins: [],
    disabledHostPlugins: [],
    requiredToolPrefixes: [],
    reasoningEffort: "high",
  };

  it("declines out-of-scope, frozen, read-only, and parent-traversal file changes before disk write", () => {
    expect(evaluateFileChangeApproval(["src/auth/login.ts"], policy).decision).toBe("accept");
    expect(evaluateFileChangeApproval(["src/billing/pay.ts"], policy).decision).toBe("decline");
    expect(evaluateFileChangeApproval(["tests/auth.test.ts"], policy).decision).toBe("decline");
    expect(evaluateFileChangeApproval(["../outside.ts"], policy).decision).toBe("decline");
    expect(evaluateFileChangeApproval(["src/auth/login.ts"], { ...policy, writeScope: [] }).decision).toBe(
      "decline",
    );
  });

  it("declines git branch/push mutations while allowing safe test/status commands", () => {
    expect(evaluateCommandApproval("pnpm test").decision).toBe("accept");
    expect(evaluateCommandApproval("git status").decision).toBe("accept");
    expect(evaluateCommandApproval("git push origin main").decision).toBe("decline");
    expect(evaluateCommandApproval("git checkout main").decision).toBe("decline");
    expect(evaluateCommandApproval("git reset --hard HEAD~1").decision).toBe("decline");
    expect(evaluateCommandApproval("rm -rf /").decision).toBe("decline");
  });
});

describe("CodexAppServerAdapter persistent multi-thread lifecycle, guards & turn/steer", () => {
  const baseCtx: WakeupContextPack = {
    runId: "run-app-1",
    goal: "Build auth",
    agentId: "dev_auth",
    role: "dev",
    roleTitle: "Developer",
    roleInstructions: "",
    moduleId: "auth",
    turnToken: "tok-app-1",
    nativeSessionId: null,
    writeScope: ["src/auth/**"],
    readContracts: [],
    frozenPaths: ["tests/**"],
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

  it("reuses persistent app-server, enforces pre-write/command guards, forwards effort, and supports live turn/steer", async () => {
    const dir = makeTmpDir("codex-app-fake-");
    const logPath = path.join(dir, "rpc-log.jsonl");
    const fakeServer = path.join(dir, "fake-app-server.mjs");

    fs.writeFileSync(
      fakeServer,
      `
import fs from "node:fs";
import readline from "node:readline";
const logPath = ${JSON.stringify(logPath)};
const log = (x) => fs.appendFileSync(logPath, JSON.stringify(x) + "\\n");
const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\\n");
const pendingSrv = new Map();
let srvId = 9000;
function askClient(method, params) {
  const id = srvId++;
  return new Promise((resolve) => {
    pendingSrv.set(id, resolve);
    send({ jsonrpc: "2.0", id, method, params });
  });
}

let turnCount = 0;
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.id != null && !msg.method && pendingSrv.has(msg.id)) {
    const fn = pendingSrv.get(msg.id);
    pendingSrv.delete(msg.id);
    fn(msg.result);
    return;
  }
  log({ method: msg.method, params: msg.params });
  if (msg.method === "initialize") {
    send({ jsonrpc: "2.0", id: msg.id, result: { userAgent: "fake-codex/1.0" } });
  } else if (msg.method === "thread/start") {
    send({ jsonrpc: "2.0", id: msg.id, result: { thread: { id: "thr_persist_1" } } });
  } else if (msg.method === "thread/name/set") {
    send({ jsonrpc: "2.0", id: msg.id, result: {} });
  } else if (msg.method === "thread/resume") {
    send({ jsonrpc: "2.0", id: msg.id, result: { thread: { id: msg.params.threadId } } });
  } else if (msg.method === "turn/start") {
    turnCount += 1;
    const tid = "turn_" + turnCount;
    send({ jsonrpc: "2.0", id: msg.id, result: { turn: { id: tid } } });
    send({ jsonrpc: "2.0", method: "turn/started", params: { threadId: msg.params.threadId, turn: { id: tid } } });

    if (turnCount === 1) {
      // 1. Out-of-scope fileChange approval -> must be declined!
      send({
        jsonrpc: "2.0",
        method: "item/started",
        params: { threadId: msg.params.threadId, turnId: tid, item: { id: "fc_bad", type: "fileChange", changes: [{ path: "src/other/evil.ts" }] } },
      });
      const badFileDec = await askClient("item/fileChange/requestApproval", {
        threadId: msg.params.threadId, turnId: tid, itemId: "fc_bad", startedAtMs: 1,
      });
      log({ badFileDec });

      // 2. Forbidden git push command -> must be declined!
      const badCmdDec = await askClient("item/commandExecution/requestApproval", {
        threadId: msg.params.threadId, turnId: tid, itemId: "cmd_bad", command: "git push origin main", startedAtMs: 2,
      });
      log({ badCmdDec });

      // 3. Emit an item/completed marker so test triggers live turn/steer deterministically!
      send({
        jsonrpc: "2.0",
        method: "item/completed",
        params: { threadId: msg.params.threadId, turnId: tid, item: { id: "m1", type: "agentMessage", text: "READY_FOR_STEER" } },
      });
    } else {
      // Turn 2: simulate failed turn (fault injection)
      send({
        jsonrpc: "2.0",
        method: "turn/completed",
        params: { threadId: msg.params.threadId, turn: { id: tid, status: "failed", error: { message: "simulated upstream error" } } },
      });
    }
  } else if (msg.method === "turn/steer") {
    send({ jsonrpc: "2.0", id: msg.id, result: {} });
    send({
      jsonrpc: "2.0",
      method: "turn/completed",
      params: { threadId: msg.params.threadId, turn: { id: msg.params.expectedTurnId, status: "completed", usage: { inputTokens: 20, outputTokens: 10 } } },
    });
  } else if (msg.method === "turn/interrupt") {
    send({ jsonrpc: "2.0", id: msg.id, result: {} });
  }
});
`,
      "utf8",
    );

    const wrapperCmd =
      process.platform === "win32" ? path.join(dir, "codex.cmd") : path.join(dir, "codex.sh");
    if (process.platform === "win32") {
      fs.writeFileSync(wrapperCmd, `@echo off\r\n"${process.execPath}" "${fakeServer}" %*\r\n`, "utf8");
    } else {
      fs.writeFileSync(wrapperCmd, `#!/bin/sh\nexec "${process.execPath}" "${fakeServer}" "$@"\n`, { mode: 0o755 });
    }

    const slot = HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: "codex-app-fake",
      harness_type: "codex_cli",
      command: wrapperCmd,
      model: "gpt-5.4",
    });
    const policy: SecurityPolicy = {
      worktreeRoot: dir,
      writeScope: ["src/auth/**"],
      readContracts: [],
      frozenPaths: ["tests/**"],
      disableNativeSubagents: true,
      turnTimeoutSeconds: 30,
      extraMcpServers: [],
      enabledHostPlugins: [],
      disabledHostPlugins: [],
      requiredToolPrefixes: [],
      reasoningEffort: "xhigh",
    };

    const adapter = new CodexAppServerAdapter(slot);
    try {
      const evs1 = [];
      let steered = false;
      for await (const ev of adapter.startTurn(baseCtx, dir, "http://127.0.0.1:41000/mcp", policy)) {
        evs1.push(ev);
        if (ev.summary === "READY_FOR_STEER") {
          steered = await adapter.steerTurn("run-app-1", "dev_auth", "Use Argon2id");
        }
      }
      expect(steered).toBe(true);
      expect(adapter.getThreadId("run-app-1", "dev_auth")).toBe("thr_persist_1");
      expect(evs1.some((e) => e.summary.includes("PRE-WRITE GUARD DECLINED"))).toBe(true);
      expect(evs1.some((e) => e.summary.includes("COMMAND GUARD DECLINED"))).toBe(true);
      expect(evs1.some((e) => e.kind === "usage" && e.tokens === 30)).toBe(true);

      // Turn 2: reuses same thread via thread/resume + tests fault injection (failed turn)
      const evs2 = [];
      for await (const ev of adapter.startTurn(
        { ...baseCtx, turnToken: "tok-app-2" },
        dir,
        "http://127.0.0.1:41000/mcp",
        policy,
      )) {
        evs2.push(ev);
      }
      expect(evs2.some((e) => e.kind === "error" && e.data.errorCode === "CODEX_TURN_FAILED")).toBe(true);

      const logLines = fs
        .readFileSync(logPath, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(logLines.some((l) => l.method === "thread/start")).toBe(true);
      expect(
        logLines.some(
          (l) =>
            l.method === "thread/name/set" &&
            String((l.params as Record<string, unknown>)?.name ?? "").includes("[AI Team · 开发/auth]"),
        ),
      ).toBe(true);
      expect(logLines.some((l) => l.method === "thread/resume")).toBe(true);
      expect(logLines.some((l) => l.method === "turn/steer")).toBe(true);
      expect(
        logLines.some(
          (l) => l.method === "turn/start" && (l.params as Record<string, unknown>)?.effort === "xhigh",
        ),
      ).toBe(true);
      expect(
        logLines.some((l) => (l.badFileDec as Record<string, unknown>)?.decision === "decline"),
      ).toBe(true);
      expect(
        logLines.some((l) => (l.badCmdDec as Record<string, unknown>)?.decision === "decline"),
      ).toBe(true);
    } finally {
      await adapter.dispose();
    }
  });
});
