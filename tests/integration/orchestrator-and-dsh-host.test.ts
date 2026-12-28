import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter } from "../../src/adapters/index.js";
import { GitPlaneError } from "../../src/domain/index.js";
import {
  apply as applyDshHost,
  type AppliedDshHostHandle,
  type DshToolDefinition,
} from "../../src/dsh-host/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../../src/runtime/index.js";
import { createRealGitRepo, createTempDir, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const extraDirs: string[] = [];
const handlesToDispose: AppliedDshHostHandle[] = [];
const orchestratorsToClose: TeamOrchestrator[] = [];

afterEach(async () => {
  while (handlesToDispose.length > 0) {
    await handlesToDispose.pop()!.dispose();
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

describe("TeamOrchestrator end-to-end dynamic plan, reject_plan re-wake, delivery & DSH host", () => {
  it("runs propose_plan -> reject_plan re-wake -> approve -> dynamic spawn -> verify -> merge -> deliver", async () => {
    const repo = await createRealGitRepo("orch-e2e");
    fixtures.push(repo);
    const cfgDir = createTempDir("orch-cfg");
    extraDirs.push(cfgDir);

    const configStore = new LayeredConfigStore(cfgDir);
    configStore.applyPatch({
      roles: { architect: 1, dev_per_module: 1, qa: 0, reviewer: 1 },
      policy: {
        isolation_mode: "write_guard",
        hide_tests_from_devs: true,
        require_plan_approval: true,
      },
    });

    const verifyCmd = [process.execPath, "tests/app.test.mjs"];
    const orchestrator = new TeamOrchestrator({
      configStore,
      defaultVerificationCommand: verifyCmd,
    });
    orchestratorsToClose.push(orchestrator);

    const liveUpdates: string[] = [];
    orchestrator.subscribe((u) => liveUpdates.push(u.type));

    // Late-bound proxy MCP caller pointing to the session's McpCollaborationServer.
    let activeRunId = "";
    const adapter = new MockAdapter({
      mcpCaller: {
        callTool: (tok, name, args) =>
          orchestrator.getSession(activeRunId).mcpServer.callTool(tok, name, args),
      },
    });

    let architectSawRejection = false;
    adapter.registerAgentTurns("architect-1", [
      // Turn 1: propose initial plan -> pauses for human plan_approval
      async (turn) => {
        const res = await turn.callTool("propose_plan", {
          summary: "Initial single-module plan",
          modules: [{ module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] }],
        });
        expect(res.code).toBe("PLAN_AWAITING_APPROVAL");
      },
      // Turn 2: woken automatically after reject_plan with human guidance!
      async (turn) => {
        architectSawRejection = turn.ctx.unreadMessages.some((m) =>
          m.content.includes("Also assign initial ticket"),
        );
        const res = await turn.callTool("propose_plan", {
          summary: "Revised plan with initial ticket",
          modules: [{ module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] }],
          initial_tickets: [
            { module_id: "auth", title: "Harden login", objective: "Trim blank username" },
          ],
        });
        expect(res.code).toBe("PLAN_AWAITING_APPROVAL");
      },
    ]);

    let devTicketId = "";
    adapter.registerAgentTurns("dev-auth-1", [
      async (turn) => {
        // Verify write_guard hid tests/ while keeping src/billing/ visible!
        expect(fs.existsSync(path.join(turn.worktree, "src/billing/invoice.js"))).toBe(true);
        expect(fs.existsSync(path.join(turn.worktree, "tests/app.test.mjs"))).toBe(false);

        devTicketId = turn.ctx.activeTickets[0]!.ticketId;
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: devTicketId,
          summary: "Trim blank usernames",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("SUBMITTED_FOR_REVIEW");
      },
    ]);

    adapter.registerAgentTurns("reviewer-1", [
      async (turn) => {
        const res = await turn.callTool("submit_review", {
          review_id: devTicketId,
          verdict: "approve",
          comments: "Clean and verified",
        });
        expect(res.code).toBe("REVIEW_APPROVED");
      },
    ]);

    // 1. Start run (without autoDrain first so we bind activeRunId, then drain).
    const started = await orchestrator.startRun({
      goal: "Harden login",
      repoRoot: repo.dir,
      adapterOverride: adapter,
      autoDrain: false,
    });
    activeRunId = started.run.runId;
    await orchestrator.getSession(activeRunId).scheduler.runUntilIdle();

    const snap1 = orchestrator.getSnapshot(activeRunId);
    expect(snap1.run.status).toBe("awaiting_plan");
    expect(snap1.openDecisions).toHaveLength(1);

    // 2. Human rejects plan with guidance -> architect automatically revises!
    const snap2 = await orchestrator.resolveDecision({
      runId: activeRunId,
      decisionId: snap1.openDecisions[0]!.decisionId,
      chosenOption: "reject_plan",
      humanGuidance: "Also assign initial ticket for auth module.",
      autoDrain: true,
    });
    expect(architectSawRejection).toBe(true);
    expect(snap2.run.status).toBe("awaiting_plan");
    expect(snap2.openDecisions).toHaveLength(1);

    // 3. Human approves revised plan -> dynamically spawns dev-auth-1 -> verifies -> reviews -> merges!
    const snap3 = await orchestrator.resolveDecision({
      runId: activeRunId,
      decisionId: snap2.openDecisions[0]!.decisionId,
      chosenOption: "approve_plan",
      autoDrain: true,
    });
    expect(snap3.agents.some((a) => a.agentId === "dev-auth-1")).toBe(true);
    expect(snap3.run.status).toBe("awaiting_delivery");
    expect(liveUpdates.includes("snapshot")).toBe(true);

    // 4. Failure case: dirty working tree blocks delivery to main.
    const dirtyFile = path.join(repo.dir, "dirty_untracked.tmp");
    fs.writeFileSync(dirtyFile, "uncommitted", "utf8");
    await expect(orchestrator.deliverToMain(activeRunId)).rejects.toThrow(GitPlaneError);
    fs.unlinkSync(dirtyFile);

    // 5. Clean working tree -> explicit delivery merges team/integration into main!
    const { deliveredSha, snapshot: deliveredSnap } = await orchestrator.deliverToMain(activeRunId);
    expect(deliveredSnap.run.status).toBe("delivered");
    expect(await repo.runner.revParse(repo.dir, "refs/heads/main")).toBe(deliveredSha);
    expect(fs.readFileSync(path.join(repo.dir, "src/auth/login.js"), "utf8")).toContain("trim()");
  });

  it("wires DSH single-process host plugin tools, volatile config sync, and LiveRoomServer SSE/CORS", async () => {
    const repo = await createRealGitRepo("dsh-host");
    fixtures.push(repo);
    const cfgDir = createTempDir("dsh-host-cfg");
    extraDirs.push(cfgDir);
    const configStore = new LayeredConfigStore(cfgDir);

    const registeredTools = new Map<string, DshToolDefinition>();
    const listeners = new Map<string, (() => void)[]>();

    const ctx = {
      tools: {
        register(tool: DshToolDefinition) {
          registeredTools.set(tool.name, tool);
        },
      },
      on(ev: string, fn: () => void) {
        const list = listeners.get(ev) ?? [];
        list.push(fn);
        listeners.set(ev, list);
      },
    };

    let currentIsolation = "write_guard";
    const volatileConfig = {
      defaultSlotId: { get: () => "default-mock" },
      isolationMode: { get: () => currentIsolation },
      hideTestsFromDevs: { get: () => true },
      architectSlotId: { get: () => "deepseek_harness:deepseek-account/DeepSeek-V4-Pro" },
    };

    const handle = applyDshHost(ctx, volatileConfig, { configStore, liveRoomPort: 0 });
    handlesToDispose.push(handle);
    const liveUrl = await handle.liveRoom.start();

    // 1. All 10 native DSH host tools registered directly in-process.
    expect([...registeredTools.keys()].sort()).toEqual([
      "ai_team_agent_control",
      "ai_team_configure",
      "ai_team_decide",
      "ai_team_deliver",
      "ai_team_get_config",
      "ai_team_interject",
      "ai_team_list_models",
      "ai_team_request_rework",
      "ai_team_start",
      "ai_team_status",
    ]);

    // 2. Volatile config hot-sync persisted straight into LayeredConfigStore without Python.
    expect(configStore.loadProfile().policy.isolation_mode).toBe("write_guard");
    expect(configStore.loadProfile().models.role_overrides.architect).toBe(
      "deepseek_harness:deepseek-account/DeepSeek-V4-Pro",
    );

    // Trigger hot reload via `loader/volatile-update`.
    currentIsolation = "strict_sparse";
    for (const fn of listeners.get("loader/volatile-update") ?? []) fn();
    expect(configStore.loadProfile().policy.isolation_mode).toBe("strict_sparse");

    // 3. LiveRoomServer serves health/latest and rejects untrusted browser Origins with 403.
    const health = await fetch(`${liveUrl}/api/health`);
    expect(health.status).toBe(200);

    const evilCors = await fetch(`${liveUrl}/api/runs/latest`, {
      headers: { Origin: "https://evil.example" },
    });
    expect(evilCors.status).toBe(403);
  });

  it("emits valid DSH plugin bundle under ts/dist/dsh-plugin/ with settings + sidebar live room", () => {
    const outDir = path.resolve(process.cwd(), "dist", "dsh-plugin");
    const pkgPath = path.join(outDir, "package.json");
    const hostPath = path.join(outDir, "index.js");
    const clientPath = path.join(outDir, "client.js");
    const patchPath = path.join(outDir, "cordis.patch.yml");

    expect(fs.existsSync(pkgPath)).toBe(true);
    expect(fs.existsSync(hostPath)).toBe(true);
    expect(fs.existsSync(clientPath)).toBe(true);
    expect(fs.existsSync(patchPath)).toBe(true);

    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      dsh: { client: { inject: string[] } };
    };
    expect(pkg.dsh.client.inject).toContain("@deepseek-ai/dsh-api-remotes");

    const clientCode = fs.readFileSync(clientPath, "utf8");
    expect(clientCode).toContain("window.__ModuleLoader__.load");
    expect(clientCode).toContain("plugins.bundle.config");
    expect(clientCode).toContain("sidebar.panellist");
  });
});
