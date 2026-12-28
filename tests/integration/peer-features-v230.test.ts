import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter, type HarnessAdapter } from "../../src/adapters/index.js";
import { startInteractiveDemo } from "../../src/cli/demo-runner.js";
import { CodexPluginMcpServer, renderCodexLiveRoomHtml } from "../../src/codex-plugin/index.js";
import type { SecurityPolicy } from "../../src/domain/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../../src/runtime/index.js";
import { createRealGitRepo, createTempDir, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const extraDirs: string[] = [];
const orchestratorsToClose: TeamOrchestrator[] = [];
const serversToClose: CodexPluginMcpServer[] = [];

afterEach(async () => {
  while (serversToClose.length > 0) {
    await serversToClose.pop()!.close();
  }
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

describe("v2.3.0 peer-benchmarked features & audit fixes", () => {
  it("falls back developer reasoningEffort to role_reasoning_effort.dev, tracks per-agent usage/worktree, and completes PR rework closure", async () => {
    const repo = await createRealGitRepo("peer-v230");
    fixtures.push(repo);
    const cfgDir = createTempDir("peer-v230-cfg");
    extraDirs.push(cfgDir);

    const configStore = new LayeredConfigStore(cfgDir);
    configStore.applyPatch({
      roles: { architect: 1, dev_per_module: 1, qa: 0, reviewer: 1 },
      models: {
        role_reasoning_effort: { architect: "high", dev: "medium", reviewer: "low" },
      },
      policy: {
        isolation_mode: "write_guard",
        hide_tests_from_devs: true,
        require_plan_approval: false,
      },
    });

    const orchestrator = new TeamOrchestrator({
      configStore,
      defaultVerificationCommand: [process.execPath, "tests/app.test.mjs"],
    });
    orchestratorsToClose.push(orchestrator);

    let activeRunId = "";
    const observedPolicyByAgent = new Map<string, SecurityPolicy>();
    const inner = new MockAdapter({
      mcpCaller: {
        callTool: (tok, name, args) =>
          orchestrator.getSession(activeRunId).mcpServer.callTool(tok, name, args),
      },
      tokensPerTurn: 0,
      costPerTurnUsd: 0,
    });

    // Spy adapter wrapper to record SecurityPolicy (reasoningEffort) per agent turn
    const spyAdapter: HarnessAdapter = {
      capabilities: inner.capabilities,
      async *startTurn(ctx, worktree, mcpEndpoint, policy) {
        observedPolicyByAgent.set(ctx.agentId, policy);
        for await (const ev of inner.startTurn(ctx, worktree, mcpEndpoint, policy)) {
          yield ev;
        }
      },
      cancel: (token) => inner.cancel(token),
      healthcheck: () => inner.healthcheck(),
    };

    inner.registerAgentTurns("architect-1", [
      async (turn) => {
        turn.emit({
          kind: "usage",
          summary: "usage",
          data: { input_tokens: 1000, cached_input_tokens: 700, output_tokens: 200 },
          tokens: 1200,
          costUsd: 0.012,
        });
        await turn.callTool("propose_plan", {
          summary: "Auth module plan",
          modules: [{ module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] }],
          initial_tickets: [
            { module_id: "auth", title: "Trim login", objective: "Trim blank usernames" },
          ],
        });
      },
    ]);

    const submittedTickets: string[] = [];
    inner.registerAgentTurns("dev-auth-1", [
      // Turn 1: initial feature implementation
      async (turn) => {
        const ticketId = turn.ctx.activeTickets[0]!.ticketId;
        submittedTickets.push(ticketId);
        turn.emit({
          kind: "usage",
          summary: "usage",
          data: { input_tokens: 2000, cached_input_tokens: 1500, output_tokens: 400 },
          tokens: 2400,
          costUsd: 0.024,
        });
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: ticketId,
          summary: "Initial trim login",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("SUBMITTED_FOR_REVIEW");
      },
      // Turn 2: PR review rework requested by human
      async (turn) => {
        const reworkTicket = turn.ctx.activeTickets.find((t) => t.ticketId.startsWith("RW"));
        expect(reworkTicket).toBeDefined();
        submittedTickets.push(reworkTicket!.ticketId);
        expect(turn.ctx.unreadMessages.some((m) => m.content.includes("reject > 64 chars"))).toBe(
          true,
        );
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0 && user.trim().length <= 64; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: reworkTicket!.ticketId,
          summary: "Enforce 64-char max length",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("SUBMITTED_FOR_REVIEW");
      },
    ]);

    inner.registerAgentTurns("reviewer-1", [
      async (turn) => {
        const res = await turn.callTool("submit_review", {
          review_id: submittedTickets[0]!,
          verdict: "approve",
          comments: "v2 approved",
        });
        expect(res.code).toBe("REVIEW_APPROVED");
      },
      async (turn) => {
        const res = await turn.callTool("submit_review", {
          review_id: submittedTickets[1]!,
          verdict: "approve",
          comments: "rework approved",
        });
        expect(res.code).toBe("REVIEW_APPROVED");
      },
    ]);

    const started = await orchestrator.startRun({
      goal: "Harden login validation",
      repoRoot: repo.dir,
      adapterOverride: spyAdapter,
      autoDrain: false,
    });
    activeRunId = started.run.runId;
    await orchestrator.drainWithQaGate(orchestrator.getSession(activeRunId));
    const snap1 = orchestrator.getSnapshot(activeRunId);
    expect(snap1.run.status).toBe("awaiting_delivery");

    // 1. Verify developer agent received role_reasoning_effort["dev"] = "medium" (bugfix!)
    expect(observedPolicyByAgent.get("architect-1")?.reasoningEffort).toBe("high");
    expect(observedPolicyByAgent.get("dev-auth-1")?.reasoningEffort).toBe("medium");
    expect(observedPolicyByAgent.get("reviewer-1")?.reasoningEffort).toBe("low");

    // 2. Verify per-agent usage attribution & worktree metadata in agentInspect
    const devInsp = snap1.agentInspect["dev-auth-1"]!;
    expect(devInsp.worktreePath).toBeTruthy();
    expect(devInsp.branchName).toContain("agent-dev-auth-1");
    expect(devInsp.usage.totalTokens).toBe(2400);
    expect(devInsp.usage.cachedInputTokens).toBe(1500);
    expect(devInsp.usage.cacheHitRate).toBeCloseTo(0.75, 2);
    expect(devInsp.usage.costUsd).toBeCloseTo(0.024, 4);

    const archInsp = snap1.agentInspect["architect-1"]!;
    expect(archInsp.usage.totalTokens).toBe(1200);
    expect(archInsp.usage.cacheHitRate).toBeCloseTo(0.7, 2);

    // 3. Fault injection: empty rework feedback must be rejected
    await expect(
      orchestrator.requestDeliveryRework({ runId: activeRunId, feedback: "   " }),
    ).rejects.toThrow(/feedback is required/i);

    // 4. PR review -> Rework -> Re-verify -> Re-merge closure
    const reworkRes = await orchestrator.requestDeliveryRework({
      runId: activeRunId,
      feedback: "Please also reject > 64 chars usernames",
      moduleId: "auth",
      autoDrain: true,
    });
    expect(reworkRes.ticketId.startsWith("RW")).toBe(true);
    expect(reworkRes.assigneeAgentId).toBe("dev-auth-1");
    expect(reworkRes.snapshot.run.status).toBe("awaiting_delivery");
    expect(reworkRes.snapshot.revisions.length).toBeGreaterThanOrEqual(3); // v1 baseline + v2 + v3 rework

    const sumDiff = await orchestrator.getDeliverySummaryDiff(activeRunId);
    expect(sumDiff.diff).toContain("<= 64");
  });

  it("streams live SSE snapshots on Codex LocalConsoleServer /api/events and renders v2.3.0 UI controls", async () => {
    const html = renderCodexLiveRoomHtml();
    expect(html).toContain("renderFileGroupedDiff");
    expect(html).toContain("btn-send-rework");
    expect(html).toContain("data-copy-text");
    expect(html).toContain("/api/events");
    expect(html).toContain("dep-tag");
    expect(html).toContain("ws-tabs");
    expect(html).toContain("diffstat");
    expect(html).toContain("telemetry");
    expect(html).toContain("composer");
    expect(html).toContain("agent-rail");

    const cfgDir = createTempDir("codex-sse-cfg");
    extraDirs.push(cfgDir);
    const configStore = new LayeredConfigStore(cfgDir);
    const orchestrator = new TeamOrchestrator({ configStore });
    const server = new CodexPluginMcpServer({
      configStore,
      orchestrator,
      enableDesktopNotify: false,
    });
    serversToClose.push(server);

    const baseUrl = await server.startLocalConsole(0);
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/api/events`, { signal: controller.signal });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");

    const reader = res.body!.getReader();
    const chunk = await reader.read();
    const text = new TextDecoder().decode(chunk.value);
    expect(text).toContain(": connected");
    controller.abort();
  });

  it("starts a $0 interactive sandbox demo with 2 modules, review back-and-forth, PR diff, and live rework", async () => {
    const demo = await startInteractiveDemo({ port: 0, openBrowser: false });
    try {
      expect(demo.snapshot.run.status).toBe("awaiting_delivery");
      expect(demo.snapshot.modules).toHaveLength(2);
      expect(demo.snapshot.revisions.length).toBeGreaterThanOrEqual(3);
      // Verify live workbench HTTP serves HTML & summary PR diff
      const pageRes = await fetch(demo.roomUrl);
      expect(pageRes.status).toBe(200);
      const diffResp = await fetch(`${demo.url}/api/tool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "ai_team_diff",
          arguments: { run_id: demo.runId, revision_id: "summary" },
        }),
      });
      const diffBody = (await diffResp.json()) as {
        structuredContent?: { ok?: boolean; files_changed?: string[] };
      };
      expect(diffBody.structuredContent?.ok).toBe(true);
      expect(diffBody.structuredContent?.files_changed).toContain("src/auth/login.js");
      expect(diffBody.structuredContent?.files_changed).toContain("src/billing/invoice.js");

      // Verify interactive rework button works live in demo mode at $0 cost
      const rwResp = await fetch(`${demo.url}/api/tool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "ai_team_request_rework",
          arguments: {
            run_id: demo.runId,
            module_id: "auth",
            feedback: "Add comment noting demo rework",
            background: false,
          },
        }),
      });
      const rwBody = (await rwResp.json()) as {
        structuredContent?: { ok?: boolean; snapshot?: { run?: { status?: string } } };
      };
      expect(rwBody.structuredContent?.ok).toBe(true);
      expect(rwBody.structuredContent?.snapshot?.run?.status).toBe("awaiting_delivery");
    } finally {
      await demo.close();
    }
  });
});
