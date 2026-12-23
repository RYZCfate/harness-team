import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter } from "../../src/adapters/index.js";
import { CollaborationBus } from "../../src/bus/index.js";
import { TeamProfileSchema, renderWakeupPrompt } from "../../src/domain/index.js";
import {
  MergeGate,
  WorktreeManager,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "../../src/git-plane/index.js";
import {
  MCP_TOOL_NAMES,
  McpCollaborationServer,
  McpHttpBridge,
  TurnTokenRegistry,
} from "../../src/mcp/index.js";
import { WakeupScheduler } from "../../src/scheduler/index.js";
import { Database, StateRepository } from "../../src/storage/index.js";
import { ShadowVerifier } from "../../src/verifier/index.js";
import { createRealGitRepo, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const openDbs: Database[] = [];
const activeBridges: McpHttpBridge[] = [];

afterEach(async () => {
  while (activeBridges.length > 0) {
    await activeBridges.pop()!.stop();
  }
  while (openDbs.length > 0) {
    openDbs.pop()!.close();
  }
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
});

describe("End-to-End Scheduler, Mandatory Tool Gate, Skill Injection & MCP Streamable HTTP", () => {
  it("runs a full delegate -> hidden verify -> review -> serialized merge lifecycle with MockAdapter", async () => {
    const repo = await createRealGitRepo("sched-e2e");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    // Add a role skill file inside repo to verify Skill injection into WakeupContextPack.
    fs.mkdirSync(path.join(repo.dir, "skills", "auth-guide"), { recursive: true });
    fs.writeFileSync(
      path.join(repo.dir, "skills", "auth-guide", "SKILL.md"),
      "# Auth Skill\nAlways reject blank usernames.\n",
      "utf8",
    );

    const db = new Database(path.join(repo.dir, ".ai_team", "state.db"));
    db.connect();
    openDbs.push(db);
    const store = new StateRepository(db);

    const profile = TeamProfileSchema.parse({
      roles: { reviewer: 1 },
      policy: {
        isolation_mode: "write_guard",
        hide_tests_from_devs: true,
        require_plan_approval: false,
      },
      role_loadouts: {
        developer: { skills: ["skills/auth-guide"] },
      },
    });

    store.createRun({
      runId: "run-e2e",
      goal: "Harden auth login",
      repoRoot: repo.dir,
      sourceBranch,
      sourceHeadSha,
      status: "running",
      profileSnapshot: JSON.stringify(profile),
    });

    const wtMgr = new WorktreeManager(repo.runner);
    const verifier = new ShadowVerifier(wtMgr);
    const tokens = new TurnTokenRegistry();

    const { worktreePath: devWt, branchName: devBranch } = await wtMgr.createAgentWorktree(
      repo.dir,
      {
        agentId: "dev-auth-1",
        integrationSha,
        writeScope: ["src/auth/**"],
        isolationMode: "write_guard",
        hideTests: true,
      },
    );
    const { worktreePath: revWt, branchName: revBranch } = await wtMgr.createAgentWorktree(
      repo.dir,
      {
        agentId: "reviewer-1",
        integrationSha,
        writeScope: [],
        isolationMode: "write_guard",
        hideTests: false,
      },
    );

    store.createAgent({
      agentId: "architect-1",
      runId: "run-e2e",
      role: "architect",
      slotId: "mock",
      writeScope: ["contracts/**"],
      lastGreenSha: integrationSha,
    });
    store.createAgent({
      agentId: "dev-auth-1",
      runId: "run-e2e",
      role: "developer",
      moduleId: "auth",
      slotId: "mock",
      worktreePath: devWt,
      branchName: devBranch,
      lastGreenSha: integrationSha,
      writeScope: ["src/auth/**"],
    });
    store.createAgent({
      agentId: "reviewer-1",
      runId: "run-e2e",
      role: "reviewer",
      slotId: "mock",
      worktreePath: revWt,
      branchName: revBranch,
      lastGreenSha: integrationSha,
      writeScope: [],
    });

    const verifyCmd = [process.execPath, "tests/app.test.mjs"];
    const bus = new CollaborationBus({
      repoRoot: repo.dir,
      runId: "run-e2e",
      store,
      profile,
      worktrees: wtMgr,
      verifier,
      runner: repo.runner,
      defaultVerificationCommand: verifyCmd,
    });
    const mcpServer = new McpCollaborationServer({ bus, tokens });
    const adapter = new MockAdapter({ mcpCaller: mcpServer, tokensPerTurn: 200, costPerTurnUsd: 0.01 });
    const mergeGate = new MergeGate({
      repoRoot: repo.dir,
      store,
      verifier,
      worktrees: wtMgr,
      runner: repo.runner,
    });

    let capturedDevPrompt = "";
    let delegatedTicketId = "";

    adapter.registerAgentTurns("architect-1", [
      async (turn) => {
        const res = await turn.callTool("delegate", {
          to_agent: "dev-auth-1",
          title: "Trim username in login()",
          objective: "Reject whitespace-only usernames",
        });
        delegatedTicketId = String(res.data.ticket_id);
      },
    ]);

    adapter.registerAgentTurns("dev-auth-1", [
      async (turn) => {
        capturedDevPrompt = renderWakeupPrompt(turn.ctx);
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: delegatedTicketId,
          summary: "Trim username in login()",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("SUBMITTED_FOR_REVIEW");
      },
    ]);

    adapter.registerAgentTurns("reviewer-1", [
      async (turn) => {
        const res = await turn.callTool("submit_review", {
          review_id: delegatedTicketId,
          verdict: "approve",
          comments: "LGTM",
        });
        expect(res.code).toBe("REVIEW_APPROVED");
      },
    ]);

    const scheduler = new WakeupScheduler({
      repoRoot: repo.dir,
      runId: "run-e2e",
      store,
      profile,
      bus,
      tokens,
      adapter,
      worktrees: wtMgr,
      mergeGate,
      verificationCommand: verifyCmd,
    });

    scheduler.enqueueWake("architect-1", "start");
    const merges = await scheduler.runUntilIdle();

    expect(merges).toHaveLength(1);
    expect(merges[0]?.status).toBe("merged");
    expect(capturedDevPrompt).toContain("Always reject blank usernames");
    expect(store.getTicket(delegatedTicketId).state).toBe("Merged");
    expect(await repo.runner.revParse(repo.dir, "refs/heads/main")).toBe(repo.initialSha);
  });

  it("enforces mandatory tool-call evidence gate (2 strikes -> Blocked_Human + decision card)", async () => {
    const repo = await createRealGitRepo("tool-gate");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const db = new Database(path.join(repo.dir, ".ai_team", "state.db"));
    db.connect();
    openDbs.push(db);
    const store = new StateRepository(db);

    const profile = TeamProfileSchema.parse({
      role_loadouts: {
        qa: { required_tool_prefixes: ["mcp__playwright__"] },
      },
    });
    store.createRun({
      runId: "run-gate",
      goal: "Verify UI",
      repoRoot: repo.dir,
      sourceBranch,
      sourceHeadSha,
      status: "running",
      profileSnapshot: JSON.stringify(profile),
    });
    store.createAgent({
      agentId: "qa-1",
      runId: "run-gate",
      role: "qa",
      slotId: "mock",
      lastGreenSha: integrationSha,
    });

    const wtMgr = new WorktreeManager(repo.runner);
    const tokens = new TurnTokenRegistry();
    const bus = new CollaborationBus({
      repoRoot: repo.dir,
      runId: "run-gate",
      store,
      profile,
      worktrees: wtMgr,
      runner: repo.runner,
    });
    const mcpServer = new McpCollaborationServer({ bus, tokens });
    const adapter = new MockAdapter({ mcpCaller: mcpServer });

    // QA ignores mandatory Playwright tool on both strikes.
    adapter.registerAgentHandler("qa-1", async (turn) => {
      await turn.callTool("write_handoff", { summary: "Pretended to test without Playwright" });
    });

    const scheduler = new WakeupScheduler({
      repoRoot: repo.dir,
      runId: "run-gate",
      store,
      profile,
      bus,
      tokens,
      adapter,
      worktrees: wtMgr,
    });

    scheduler.enqueueWake("qa-1", "verify");
    await scheduler.runUntilIdle();

    expect(adapter.turnCount("qa-1")).toBe(2);
    expect(store.getAgent("qa-1").state).toBe("Blocked_Human");
    const decisions = store.listOpenDecisions("run-gate");
    expect(decisions).toHaveLength(1);
    expect(decisions[0]?.title).toContain("skipped mandatory tool");
  });

  it("serves local Streamable HTTP MCP JSON-RPC 2.0 with Bearer turn_token enforcement", async () => {
    const repo = await createRealGitRepo("mcp-http");
    fixtures.push(repo);
    await ensureRuntimeExcluded(repo.dir, repo.runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repo.dir,
      "team/integration",
      repo.runner,
    );

    const db = new Database(path.join(repo.dir, ".ai_team", "state.db"));
    db.connect();
    openDbs.push(db);
    const store = new StateRepository(db);
    const profile = TeamProfileSchema.parse({});

    store.createRun({
      runId: "run-mcp",
      goal: "MCP wire test",
      repoRoot: repo.dir,
      sourceBranch,
      sourceHeadSha,
      status: "running",
      profileSnapshot: JSON.stringify(profile),
    });
    store.createAgent({
      agentId: "dev-1",
      runId: "run-mcp",
      role: "developer",
      slotId: "mock",
      lastGreenSha: integrationSha,
    });

    const tokens = new TurnTokenRegistry();
    const bus = new CollaborationBus({
      repoRoot: repo.dir,
      runId: "run-mcp",
      store,
      profile,
      runner: repo.runner,
    });
    const mcpServer = new McpCollaborationServer({ bus, tokens });
    const bridge = new McpHttpBridge(mcpServer, 0);
    const endpoint = await bridge.start();
    activeBridges.push(bridge);

    // 1. Missing token -> 401 Unauthorized.
    const unauth = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(unauth.status).toBe(401);

    // 2. Valid Bearer turn_token -> tools/list returns all 12 collaboration tools.
    const tok = tokens.issue({ runId: "run-mcp", agentId: "dev-1", role: "developer" });
    const listRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { result: { tools: { name: string }[] } };
    expect(listBody.result.tools.map((t) => t.name)).toEqual([...MCP_TOOL_NAMES]);

    // 3. tools/call write_handoff binds caller identity strictly to Bearer token (`dev-1`).
    const callRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "write_handoff",
          arguments: { summary: "Saved over Streamable HTTP", next_steps: ["Continue"] },
        },
      }),
    });
    expect(callRes.status).toBe(200);
    const callBody = (await callRes.json()) as {
      result: { isError: boolean; content: { text: string }[] };
    };
    expect(callBody.result.isError).toBe(false);
    const toolPayload = JSON.parse(callBody.result.content[0]!.text) as {
      ok: boolean;
      code: string;
      data: { path: string };
    };
    expect(toolPayload.code).toBe("HANDOFF_SAVED");
    expect(toolPayload.data.path).toBe(".ai_team/handoffs/dev-1.md");
  });
});
