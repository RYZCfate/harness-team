import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter } from "../../src/adapters/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import {
  LayeredConfigStore,
  TeamOrchestrator,
  detectProjectVerificationCommand,
  resolveHostAndRegistryMcps,
} from "../../src/runtime/index.js";
import { createRealGitRepo, createTempDir, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const extraDirs: string[] = [];
const orchestratorsToClose: TeamOrchestrator[] = [];

afterEach(async () => {
  while (orchestratorsToClose.length > 0) {
    await orchestratorsToClose.pop()!.closeAll();
  }
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
  while (extraDirs.length > 0) {
    removeDirRecursive(extraDirs.pop()!);
  }
});

describe("P0 + P1 Closure: auto-verify, post-merge QA loop, host MCP passthrough, diff, pause/stop & recovery resume", () => {
  it("P0-1: auto-detects project verification commands across Node/Python/Go/Rust/tests", () => {
    const nodeDir = createTempDir("detect-node");
    extraDirs.push(nodeDir);
    fs.writeFileSync(
      path.join(nodeDir, "package.json"),
      JSON.stringify({ scripts: { test: "vitest run" } }),
      "utf8",
    );
    fs.writeFileSync(path.join(nodeDir, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n", "utf8");
    const nodeRes = detectProjectVerificationCommand(nodeDir);
    expect(nodeRes?.detectedFrom).toBe("package.json#scripts.test");
    expect(nodeRes?.command[0]).toMatch(/^pnpm/);

    const goDir = createTempDir("detect-go");
    extraDirs.push(goDir);
    fs.writeFileSync(path.join(goDir, "go.mod"), "module example.com/app\n", "utf8");
    expect(detectProjectVerificationCommand(goDir)?.command).toEqual(["go", "test", "./..."]);

    const pyDir = createTempDir("detect-py");
    extraDirs.push(pyDir);
    fs.writeFileSync(path.join(pyDir, "pyproject.toml"), "[project]\nname='demo'\n", "utf8");
    expect(detectProjectVerificationCommand(pyDir)?.command).toEqual(["pytest", "-q"]);
  });

  it("P0-3: passes host-installed DSH MCP server definitions straight through without duplicating mcp_registry", () => {
    const fakeHome = createTempDir("passthrough-home");
    extraDirs.push(fakeHome);
    const dshProf = path.join(fakeHome, ".dsh", "profiles", "desktop");
    fs.mkdirSync(dshProf, { recursive: true });
    fs.writeFileSync(
      path.join(dshProf, "cordis.patch.yml"),
      [
        "- insert:",
        "    - id: mcp-manager",
        "      name: '@deepseek-ai/dsh-mcp-manager'",
        "      config:",
        "        servers:",
        "          playwright:",
        "            transport: stdio",
        '            command: "npx"',
        '            args: ["-y", "@playwright/mcp@latest"]',
        "",
      ].join("\n"),
      "utf8",
    );

    const resolved = resolveHostAndRegistryMcps(["playwright"], [], { homeDir: fakeHome });
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.server_id).toBe("playwright");
    expect(resolved[0]?.command).toBe("npx");
    expect(resolved[0]?.args).toEqual(["-y", "@playwright/mcp@latest"]);
  });

  it("P0-2 + P1: auto-triggers post-merge QA -> bug report -> dev fix -> QA re-verify signoff -> diff -> pause/stop & crash recovery", async () => {
    const repo = await createRealGitRepo("qa-closure");
    fixtures.push(repo);
    const cfgDir = createTempDir("qa-closure-cfg");
    extraDirs.push(cfgDir);

    const configStore = new LayeredConfigStore(cfgDir);
    configStore.applyPatch({
      roles: { architect: 1, dev_per_module: 1, qa: 1, reviewer: 0 },
      policy: {
        isolation_mode: "write_guard",
        hide_tests_from_devs: true,
        require_plan_approval: false,
      },
    });

    // No explicit verificationCommand passed -> auto-detected from `tests/app.test.mjs`!
    const orchestrator = new TeamOrchestrator({ configStore });
    orchestratorsToClose.push(orchestrator);

    let activeRunId = "";
    const adapter = new MockAdapter({
      mcpCaller: {
        callTool: (tok, name, args) =>
          orchestrator.getSession(activeRunId).mcpServer.callTool(tok, name, args),
      },
    });

    adapter.registerAgentTurns("architect-1", [
      async (turn) => {
        const res = await turn.callTool("propose_plan", {
          summary: "Auth module with QA acceptance loop",
          modules: [{ module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] }],
          initial_tickets: [
            { module_id: "auth", title: "Update login", objective: "Validate login input" },
          ],
        });
        expect(res.code).toBe("PLAN_APPROVED_SPAWNED");
      },
    ]);

    adapter.registerAgentTurns("dev-auth-1", [
      // Turn 1: forgets to reject whitespace-only strings
      async (turn) => {
        const tid = turn.ctx.activeTickets[0]!.ticketId;
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: tid,
          summary: "Check string length in login",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("QUEUED_FOR_MERGE");
      },
      // Turn 2: woken by QA's bug report -> fixes whitespace trimming!
      async (turn) => {
        const bugTicket = turn.ctx.activeTickets.find((t) => t.kind === "bug")!;
        expect(bugTicket).toBeDefined();
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: bugTicket.ticketId,
          summary: "Trim whitespace in login()",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("QUEUED_FOR_MERGE");
      },
    ]);

    let qaTurns = 0;
    adapter.registerAgentTurns("qa-1", [
      // QA Turn 1 (auto-woken after v2 merge!): catches whitespace bug via Bug Freshness Gate!
      async (turn) => {
        qaTurns += 1;
        const qaTicket = turn.ctx.activeTickets[0]!;
        expect(qaTicket.title).toContain("QA 集成回归验收 (v2)");
        const bugRes = await turn.callTool("report_bug", {
          target_module: "auth",
          title: "login() accepts whitespace-only usernames",
          repro_command: [
            process.execPath,
            "-e",
            'import("./src/auth/login.js").then(m => { if (m.login("   ") !== false) process.exit(1); })',
          ],
        });
        expect(bugRes.code).toBe("BUG_DISPATCHED");
      },
      // QA Turn 2 (auto-woken after v3 bugfix merge!): signs off QA pass!
      async (turn) => {
        qaTurns += 1;
        const qaTicket = turn.ctx.activeTickets.find((t) => t.title.includes("(v3)"))!;
        expect(qaTicket).toBeDefined();
        const signoff = await turn.callTool("signoff_qa", {
          ticket_id: qaTicket.ticketId,
          passed: true,
          summary: "All regression checks pass on v3",
        });
        expect(signoff.code).toBe("QA_SIGNED_OFF");
      },
    ]);

    const started = await orchestrator.startRun({
      goal: "Build login with automatic QA signoff",
      repoRoot: repo.dir,
      adapterOverride: adapter,
      autoDrain: false,
    });
    activeRunId = started.run.runId;
    await orchestrator.drainWithQaGate(orchestrator.getSession(activeRunId));

    const snap = orchestrator.getSnapshot(activeRunId);
    expect(qaTurns).toBe(2);
    expect(snap.run.status).toBe("awaiting_delivery");
    expect(snap.revisions).toHaveLength(3); // v1 baseline + v2 feature + v3 bugfix

    // P1: Revision diff preview returns real unified diff for v3.
    const diffText = await orchestrator.getRevisionDiff(activeRunId, 3);
    expect(diffText).toContain("user.trim().length > 0");

    // P1: Pause -> Resume -> Crash simulation -> resumeExistingRun() 6-step recovery!
    const paused = await orchestrator.pauseRun(activeRunId);
    expect(paused.run.status).toBe("paused");
    const resumed = await orchestrator.resumeRun(activeRunId, false);
    expect(resumed.run.status).toBe("running");

    // Simulate crash while dev-auth-1 is Working with dirty uncommitted file.
    const session = orchestrator.getSession(activeRunId);
    const devAgent = session.store.getAgent("dev-auth-1");
    session.store.setAgentTurnState("dev-auth-1", {
      state: "Working",
      activeRunToken: "crashed-tok",
    });
    fs.writeFileSync(path.join(devAgent.worktreePath!, "src/auth/login.js"), "// crashed edit\n");
    await orchestrator.closeRun(activeRunId);

    // Fresh orchestrator restarts and auto-recovers the interrupted run!
    const orchestrator2 = new TeamOrchestrator({ configStore });
    orchestratorsToClose.push(orchestrator2);
    const recovered = await orchestrator2.resumeExistingRun(repo.dir);
    expect(recovered).not.toBeNull();
    expect(recovered!.report.recoveredAgentIds).toEqual(["dev-auth-1"]);
    expect(recovered!.snapshot.agents.find((a) => a.agentId === "dev-auth-1")?.state).toBe("Idle");

    // P1: Emergency stop works cleanly.
    const stopped = await orchestrator2.stopRun(activeRunId);
    expect(stopped.run.status).toBe("stopped");
  });
});
