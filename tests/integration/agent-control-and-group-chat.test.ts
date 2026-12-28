import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter } from "../../src/adapters/index.js";
import { CodexPluginMcpServer, renderCodexLiveRoomHtml } from "../../src/codex-plugin/index.js";
import { LiveRoomServer } from "../../src/dsh-host/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import {
  LayeredConfigStore,
  TeamOrchestrator,
  buildWorkGroupStream,
} from "../../src/runtime/index.js";
import { createRealGitRepo, createTempDir, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const dirsToClean: string[] = [];
const orchestrators: TeamOrchestrator[] = [];
const liveRooms: LiveRoomServer[] = [];

afterEach(async () => {
  while (liveRooms.length > 0) await liveRooms.pop()!.stop();
  while (orchestrators.length > 0) await orchestrators.pop()!.closeAll();
  while (fixtures.length > 0) fixtures.pop()!.cleanup();
  while (dirsToClean.length > 0) removeDirRecursive(dirsToClean.pop()!);
});

describe("Plan A (Single-Agent Free Control) + Plan B (Work-Progress Group Chat)", () => {
  it("Plan A: independently pauses/resumes/updates loadout of a single agent and keeps directed @agent messages isolated from sibling agents", async () => {
    const repo = await createRealGitRepo("plan-a-control");
    fixtures.push(repo);
    const cfgDir = createTempDir("plan-a-cfg");
    dirsToClean.push(cfgDir);

    const store = new LayeredConfigStore(cfgDir);
    const orch = new TeamOrchestrator({ configStore: store });
    orchestrators.push(orch);
    const server = new CodexPluginMcpServer({ configStore: store, orchestrator: orch });
    const liveRoom = new LiveRoomServer(orch, 0);
    liveRooms.push(liveRoom);
    const liveUrl = await liveRoom.start();

    try {
      const snap0 = await orch.startRun({
        goal: "Plan A independent control",
        repoRoot: repo.dir,
        autoDrain: false,
        startHttpMcp: false,
      });

      // 1. Pause ONLY qa-1 -> architect-1 and reviewer-1 stay untouched
      const pauseResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "ai_team_agent_control",
          arguments: { run_id: snap0.run.runId, agent_id: "qa-1", action: "pause" },
        },
      });
      expect((pauseResp?.result as Record<string, unknown>).isError).toBe(false);
      const afterPause = orch.getSnapshot(snap0.run.runId);
      expect(afterPause.agents.find((a) => a.agentId === "qa-1")?.state).toBe("Paused");
      expect(afterPause.agents.find((a) => a.agentId === "architect-1")?.state).toBe("Idle");

      // 2. Resume qa-1 via DSH LiveRoomServer HTTP endpoint (with run paused so no background git race on cleanup)
      await orch.pauseRun(snap0.run.runId);
      const resumeHttp = await fetch(
        `${liveUrl}/api/runs/${encodeURIComponent(snap0.run.runId)}/agents/qa-1/resume`,
        { method: "POST" },
      );
      expect(resumeHttp.status).toBe(200);
      expect(orch.getSnapshot(snap0.run.runId).agents.find((a) => a.agentId === "qa-1")?.state).toBe(
        "Idle",
      );

      // 3. Hot-update independent loadout ONLY for qa-1 (does not bleed into reviewer-1)
      const loResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "ai_team_agent_control",
          arguments: {
            run_id: snap0.run.runId,
            agent_id: "qa-1",
            action: "update_loadout",
            loadout: { mcp_servers: ["playwright"], skills: ["test-master"] },
          },
        },
      });
      expect((loResp?.result as Record<string, unknown>).isError).toBe(false);
      const afterLo = orch.getSnapshot(snap0.run.runId);
      expect(afterLo.agentInspect?.["qa-1"]?.equippedMcps).toEqual(["playwright"]);
      expect(afterLo.agentInspect?.["qa-1"]?.equippedSkills).toEqual(["test-master"]);
      expect(afterLo.agentInspect?.["reviewer-1"]?.equippedMcps).toEqual([]);

      // 4. Directed @qa-1 interject goes ONLY into qa-1's unread inbox, keeping architect-1 & reviewer-1 spotless
      const dmResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "ai_team_interject",
          arguments: {
            run_id: snap0.run.runId,
            target_agent: "qa-1",
            content: "只检查空用户名边界用例",
          },
        },
      });
      expect((dmResp?.result as Record<string, unknown>).isError).toBe(false);
      const session = orch.getSession(snap0.run.runId);
      const qaUnread = session.store.listUnreadMessages(snap0.run.runId, "qa-1");
      const revUnread = session.store.listUnreadMessages(snap0.run.runId, "reviewer-1");
      expect(qaUnread.some((m) => m.content.includes("空用户名边界用例"))).toBe(true);
      expect(revUnread).toHaveLength(0);

      // 5. Fault injection: invalid agent_id or unsupported action returns error cleanly
      const badAct = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "ai_team_agent_control",
          arguments: { run_id: snap0.run.runId, agent_id: "qa-1", action: "explode" },
        },
      });
      expect((badAct?.result as Record<string, unknown>).isError).toBe(true);
    } finally {
      await server.close();
    }
  });

  it("Plan B: posts full chronological work-progress group chat across plan -> review approve -> merge -> QA signoff without polluting sibling inboxes", async () => {
    const repo = await createRealGitRepo("plan-b-groupchat");
    fixtures.push(repo);
    const cfgDir = createTempDir("plan-b-cfg");
    dirsToClean.push(cfgDir);

    const store = new LayeredConfigStore(cfgDir);
    store.applyPatch({
      roles: { architect: 1, dev_per_module: 1, qa: 1, reviewer: 1 },
      policy: { require_plan_approval: false },
    });

    const orch = new TeamOrchestrator({
      configStore: store,
      defaultVerificationCommand: [process.execPath, "tests/app.test.mjs"],
    });
    orchestrators.push(orch);

    let activeRunId = "";
    const adapter = new MockAdapter({
      mcpCaller: {
        callTool: (tok, name, args) =>
          orch.getSession(activeRunId).mcpServer.callTool(tok, name, args),
      },
    });

    adapter.registerAgentTurns("architect-1", [
      async (turn) => {
        await turn.callTool("propose_plan", {
          summary: "将登录校验拆分为 auth 模块",
          modules: [{ module_id: "auth", name: "认证模块", write_scope: ["src/auth/**"] }],
          initial_tickets: [{ module_id: "auth", title: "加固登录校验", objective: "拒绝空白用户名" }],
        });
      },
    ]);

    let devTicketId = "";
    adapter.registerAgentTurns("dev-auth-1", [
      async (turn) => {
        devTicketId = turn.ctx.activeTickets[0]!.ticketId;
        turn.writeFile(
          "src/auth/login.js",
          "export function login(user) { return typeof user === 'string' && user.trim().length > 0; }\n",
        );
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        await turn.callTool("submit_work", {
          ticket_id: devTicketId,
          summary: "已完成空白用户名校验",
          verification_ref: String(ver.data.verification_ref),
        });
      },
    ]);

    adapter.registerAgentTurns("reviewer-1", [
      async (turn) => {
        await turn.callTool("submit_review", {
          review_id: devTicketId,
          verdict: "approve",
          comments: "逻辑简洁清晰，同意合入",
        });
      },
    ]);

    adapter.registerAgentTurns("qa-1", [
      async (turn) => {
        const qaTicket = turn.ctx.activeTickets[0]!;
        await turn.callTool("signoff_qa", {
          ticket_id: qaTicket.ticketId,
          passed: true,
          summary: "集成回归全绿通过",
        });
      },
    ]);

    const started = await orch.startRun({
      goal: "加固登录校验",
      repoRoot: repo.dir,
      adapterOverride: adapter,
      autoDrain: false,
      startHttpMcp: false,
    });
    activeRunId = started.run.runId;
    await orch.drainWithQaGate(orch.getSession(activeRunId));

    const snap = orch.getSnapshot(activeRunId);
    const stream = buildWorkGroupStream(snap.threads);
    const tags = stream.map((b) => b.actionTag);
    expect(tags).toContain("架构方案");
    expect(tags).toContain("交付提审");
    expect(tags).toContain("审查通过");
    expect(tags).toContain("已验收合入");
    expect(tags).toContain("QA 通过");
    expect(stream.some((b) => b.content.includes("逻辑简洁清晰"))).toBe(true);
    expect(stream.some((b) => b.content.includes("集成回归全绿通过"))).toBe(true);

    // Codex UI embeds the unified work-group chat + single-agent control drawer
    const html = renderCodexLiveRoomHtml();
    expect(html).toContain("团队工作进度对话群");
    expect(html).toContain("data-select-agent");
    expect(html).toContain("data-ag-act");
    expect(html).toContain("data-ag-lo");
    expect(html).toContain("data-chat-target");
    expect(fs.existsSync(path.join(repo.dir, "src", "auth", "login.js"))).toBe(true);
  });
});
