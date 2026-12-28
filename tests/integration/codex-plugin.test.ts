import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  CODEX_UI_MIME_TYPE,
  CODEX_UI_RESOURCE_URI,
  CodexPluginMcpServer,
  RunProgressNarrator,
  driveElicitationCheckpoints,
  isKeyDiscussionMessage,
} from "../../src/codex-plugin/index.js";
import { ensureCodexMcpAppsEnabled } from "../../src/cli/ai-team.js";
import { GitRunner } from "../../src/git-plane/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../../src/runtime/index.js";

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

async function initTmpGitRepo(): Promise<string> {
  const dir = makeTmpDir("codex-plugin-repo-");
  const git = new GitRunner();
  await git.run(["init", "-b", "main"], { cwd: dir });
  await git.run(["config", "user.name", "Test Bot"], { cwd: dir });
  await git.run(["config", "user.email", "test@example.com"], { cwd: dir });
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src", "index.ts"), "export const ok = true;\n", "utf8");
  await git.run(["add", "-A"], { cwd: dir });
  await git.run(["commit", "-m", "initial"], { cwd: dir });
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Codex App Plugin MCP Server (MCP Apps UI, progress notifications & real Git lifecycle)", () => {
  it("exposes OpenAI MCP Extensions UI entrypoints, serves ui:// HTML, and rejects unknown resources", async () => {
    const cfgDir = makeTmpDir("codex-plugin-cfg-");
    const server = new CodexPluginMcpServer({ configStore: new LayeredConfigStore(cfgDir) });

    try {
      const init = await server.handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
      const initRes = init?.result as Record<string, unknown>;
      expect(initRes.capabilities).toEqual({
        tools: { listChanged: false },
        resources: { listChanged: false },
      });

      const toolsResp = await server.handleJsonRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      const tools = ((toolsResp?.result as Record<string, unknown>).tools ?? []) as Record<string, unknown>[];
      const openRoom = tools.find((t) => t.name === "ai_team_open_room");
      expect(openRoom).toBeDefined();
      expect(openRoom?._meta).toEqual({
        ui: { resourceUri: CODEX_UI_RESOURCE_URI, visibility: ["model", "app"] },
        "openai/ui": { entrypoints: [{ type: "global" }, { type: "thread" }] },
      });

      const resRead = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 3,
        method: "resources/read",
        params: { uri: CODEX_UI_RESOURCE_URI },
      });
      const contents = ((resRead?.result as Record<string, unknown>).contents ?? []) as Record<string, unknown>[];
      expect(contents[0]?.mimeType).toBe(CODEX_UI_MIME_TYPE);
      const html = String(contents[0]?.text);
      expect(html).toContain("ui/initialize");
      expect(html).toContain("role_reasoning_effort");
      expect(html).toContain("custom_api_slots");
      expect(html).toContain("module_overrides");
      expect(html).toContain("enabled_plugins");
      expect(html).toContain("msel-btn");
      expect(html).toContain("stages-bar");
      expect(html).not.toContain("<select ");

      // Briefing narrator filters noisy plumbing tools and distinguishes key technical choices
      expect(isKeyDiscussionMessage({ content: "架构调整：改用流式解析避免内存飙升", stance: null, kind: "reply" })).toBe(true);
      expect(isKeyDiscussionMessage({ content: "已收到，继续写代码", stance: "neutral", kind: "reply" })).toBe(false);
      const narrator = new RunProgressNarrator();
      expect(
        narrator.narrate({
          type: "agent_event",
          runId: "r1",
          agentId: "dev-1",
          event: { kind: "tool_call", summary: "write_handoff", data: { tool: "write_handoff" }, tokens: 0, costUsd: 0 },
        }),
      ).toEqual([]);

      // Local loopback console serves identical HTML + /api/tool JSON bridge
      const url = await server.startLocalConsole(0);
      const htmlResp = await fetch(`${url}/?tab=settings`);
      expect(htmlResp.status).toBe(200);
      expect(await htmlResp.text()).toContain("AI Team 协作室");
      const toolResp = await fetch(`${url}/api/tool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "ai_team_open_room", arguments: {} }),
      });
      const toolJson = (await toolResp.json()) as { structuredContent?: { settings_url?: string } };
      expect(toolJson.structuredContent?.settings_url).toBe(`${url}/?tab=settings`);

      // Fault injection: unknown resource URI returns JSON-RPC invalid params error
      const badRes = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 4,
        method: "resources/read",
        params: { uri: "ui://harness-team/missing.html" },
      });
      expect((badRes?.error as Record<string, unknown>)?.code).toBe(-32602);
    } finally {
      await server.close();
    }
  });

  it("emits notifications/progress during ai_team_start on a real Git repo and supports configure/control", async () => {
    const repo = await initTmpGitRepo();
    const cfgDir = makeTmpDir("codex-plugin-run-cfg-");
    const store = new LayeredConfigStore(cfgDir);
    const orchestrator = new TeamOrchestrator({
      configStore: store,
      defaultVerificationCommand: [process.execPath, "-e", "process.exit(0)"],
    });
    const notifications: Record<string, unknown>[] = [];
    const server = new CodexPluginMcpServer({
      configStore: store,
      orchestrator,
      onNotification: (n) => notifications.push(n),
    });

    try {
      // Idle open_room succeeds cleanly with active: false
      const idle = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "ai_team_open_room", arguments: {} },
      });
      expect(((idle?.result as Record<string, unknown>).structuredContent as Record<string, unknown>).active).toBe(false);

      // Update config via tool
      const cfgResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "ai_team_configure",
          arguments: { scope: "global", policy: { max_debate_rounds: 4 } },
        },
      });
      expect((cfgResp?.result as Record<string, unknown>).isError).toBe(false);

      // Start run with progressToken (foreground mock demo pauses at plan approval)
      const startResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "ai_team_start",
          arguments: { goal: "Add Codex plugin demo", repo_root: repo, background: false },
          _meta: { progressToken: "prog-1" },
        },
      });
      const startRes = startResp?.result as Record<string, unknown>;
      expect(startRes.isError).toBe(false);
      expect(notifications.some((n) => n.method === "notifications/progress")).toBe(true);

      // Fault injection: unknown tool returns isError: true cleanly without crashing
      const badTool = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "ai_team_nonexistent", arguments: {} },
      });
      expect((badTool?.result as Record<string, unknown>).isError).toBe(true);
    } finally {
      await server.close();
    }
  });

  it("drives native elicitation/create checkpoints when client advertises elicitation and idempotently enables enable_mcp_apps", async () => {
    const tmpCodexHome = makeTmpDir("codex-cfg-feat-");
    const cfgPath = ensureCodexMcpAppsEnabled(tmpCodexHome);
    ensureCodexMcpAppsEnabled(tmpCodexHome);
    const toml = fs.readFileSync(cfgPath, "utf8");
    expect((toml.match(/enable_mcp_apps\s*=\s*true/g) ?? []).length).toBe(1);

    const repo = await initTmpGitRepo();
    const cfgDir = makeTmpDir("codex-elicit-cfg-");
    const store = new LayeredConfigStore(cfgDir);
    const orchestrator = new TeamOrchestrator({
      configStore: store,
      defaultVerificationCommand: [process.execPath, "-e", "process.exit(0)"],
    });

    try {
      const snap = await orchestrator.startRun({
        goal: "Elicitation test",
        repoRoot: repo,
        autoDrain: false,
        startHttpMcp: false,
      });
      const session = orchestrator.getSession(snap.run.runId);
      const dec = session.store.createHumanDecision({
        decisionId: "dec-plan-1",
        runId: snap.run.runId,
        targetType: "run",
        targetId: snap.run.runId,
        triggerReason: "plan_approval",
        title: "审批模块划分方案",
        summary: "拆分为 auth 与 api 两个模块",
        options: ["approve_plan", "reject_plan"],
        actor: "architect-1",
      });
      const pendingSnap = orchestrator.getSnapshot(snap.run.runId);

      // 1. Graceful fallback when user declines elicitation
      const declined = await driveElicitationCheckpoints({
        orchestrator,
        initialSnapshot: pendingSnap,
        clientSupportsElicitation: true,
        enableDesktopNotify: false,
        requestClient: async () => ({ action: "decline" }),
      });
      expect(declined.elicitedDecisions).toBe(0);
      expect(declined.snapshot.openDecisions.length).toBe(1);

      // 2. Seamless auto-resume when user accepts elicitation form; baseline v1 alone must NOT trigger delivery prompt
      const elicitedCalls: Record<string, unknown>[] = [];
      const accepted = await driveElicitationCheckpoints({
        orchestrator,
        initialSnapshot: pendingSnap,
        clientSupportsElicitation: true,
        enableDesktopNotify: false,
        requestClient: async (method, params) => {
          elicitedCalls.push({ method, params });
          return { action: "accept", content: { option: "approve_plan", guidance: "Looks good" } };
        },
      });
      expect(elicitedCalls).toHaveLength(1);
      expect(elicitedCalls[0]?.method).toBe("elicitation/create");
      expect(accepted.elicitedDecisions).toBe(1);
      expect(accepted.delivered).toBeUndefined();
      expect(accepted.snapshot.openDecisions.some((d) => d.decisionId === dec.decisionId)).toBe(false);
    } finally {
      await orchestrator.closeAll();
    }
  });
});
