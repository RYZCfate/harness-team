/**
 * Zero-cost interactive sandbox demo (`ai-team demo`).
 * Spins up a real temporary Git repository, runs a full multi-agent choreography
 * (Architect -> 2 parallel Worktree Developers -> Code Review back-and-forth -> QA -> PR Diff),
 * and serves the live visual workbench so visitors can explore every feature at $0 API cost.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { MockAdapter } from "../adapters/index.js";
import { CodexPluginMcpServer } from "../codex-plugin/index.js";
import { GitRunner, removeDirRecursive } from "../git-plane/index.js";
import { LayeredConfigStore, TeamOrchestrator, type RunSnapshot } from "../runtime/index.js";

export interface DemoSessionHandle {
  url: string;
  roomUrl: string;
  runId: string;
  repoDir: string;
  snapshot: RunSnapshot;
  close: () => Promise<void>;
}

async function createDemoGitRepo(): Promise<string> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-team-demo-"));
  const git = new GitRunner();
  await git.run(["init", "-b", "main"], { cwd: dir });
  await git.run(["config", "user.name", "Harness Demo"], { cwd: dir });
  await git.run(["config", "user.email", "demo@harness-team.local"], { cwd: dir });

  fs.mkdirSync(path.join(dir, "src", "auth"), { recursive: true });
  fs.mkdirSync(path.join(dir, "src", "billing"), { recursive: true });
  fs.mkdirSync(path.join(dir, "tests"), { recursive: true });

  fs.writeFileSync(
    path.join(dir, "src", "auth", "login.js"),
    "export function validateLogin(user) {\n  return Boolean(user);\n}\n",
    "utf8",
  );
  fs.writeFileSync(
    path.join(dir, "src", "billing", "invoice.js"),
    "export function calcTotal(items) {\n  return items.reduce((sum, n) => sum + n, 0);\n}\n",
    "utf8",
  );
  fs.writeFileSync(
    path.join(dir, "tests", "app.test.mjs"),
    [
      'import assert from "node:assert/strict";',
      'import { validateLogin } from "../src/auth/login.js";',
      'import { calcTotal } from "../src/billing/invoice.js";',
      "",
      'assert.equal(validateLogin("alice"), true);',
      'assert.equal(validateLogin(""), false);',
      "assert.equal(calcTotal([10, 20]), 30);",
      'console.log("demo tests passed");',
      "",
    ].join("\n"),
    "utf8",
  );

  await git.run(["add", "-A"], { cwd: dir });
  await git.run(["commit", "-m", "initial demo repository"], { cwd: dir });
  return dir;
}

function openBrowserBestEffort(targetUrl: string): void {
  try {
    if (process.platform === "win32") {
      const child = spawn("cmd.exe", ["/c", "start", "", targetUrl], {
        detached: true,
        stdio: "ignore",
      });
      child.unref();
    } else if (process.platform === "darwin") {
      const child = spawn("open", [targetUrl], { detached: true, stdio: "ignore" });
      child.unref();
    } else {
      const child = spawn("xdg-open", [targetUrl], { detached: true, stdio: "ignore" });
      child.unref();
    }
  } catch {
    // Headless environments simply print the URL.
  }
}

export async function startInteractiveDemo(options?: {
  port?: number;
  openBrowser?: boolean;
}): Promise<DemoSessionHandle> {
  const repoDir = await createDemoGitRepo();
  const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-team-demo-cfg-"));
  const configStore = new LayeredConfigStore(cfgDir);
  configStore.applyPatch({
    roles: { architect: 1, dev_per_module: 1, qa: 1, reviewer: 1 },
    policy: {
      isolation_mode: "write_guard",
      hide_tests_from_devs: true,
      require_plan_approval: false,
      budget_limit_usd: 10,
    },
  });

  const orchestrator = new TeamOrchestrator({
    configStore,
    defaultVerificationCommand: [process.execPath, "tests/app.test.mjs"],
  });
  const server = new CodexPluginMcpServer({
    configStore,
    orchestrator,
    enableDesktopNotify: false,
  });

  let activeRunId = "";
  const adapter = new MockAdapter({
    mcpCaller: {
      callTool: (tok, name, args) =>
        orchestrator.getSession(activeRunId).mcpServer.callTool(tok, name, args),
    },
    tokensPerTurn: 0,
    costPerTurnUsd: 0,
  });

  const pendingReviews: string[] = [];
  let billingReviewCount = 0;

  adapter.registerAgentTurns("architect-1", [
    async (turn) => {
      turn.emit({
        kind: "usage",
        summary: "usage",
        data: { input_tokens: 1850, cached_input_tokens: 1240, output_tokens: 340 },
        tokens: 2190,
        costUsd: 0.008,
      });
      await turn.callTool("propose_plan", {
        summary: "拆分为 auth（登录校验）与 billing（账单汇总）两个独立 Worktree 模块并行开发",
        modules: [
          { module_id: "auth", name: "登录鉴权", write_scope: ["src/auth/**"] },
          {
            module_id: "billing",
            name: "账单结算",
            write_scope: ["src/billing/**"],
            depends_on: ["auth"],
          },
        ],
        initial_tickets: [
          { module_id: "auth", title: "加固用户名空白与长度校验", objective: "拒绝空白与超长用户名" },
          { module_id: "billing", title: "账单汇总精度与负数防护", objective: "保留两位小数并过滤非法金额" },
        ],
      });
    },
  ]);

  // Dynamic developer handlers support BOTH initial delivery AND live human rework clicks!
  adapter.registerAgentHandler("dev-auth-1", async (turn) => {
    const ticket =
      turn.ctx.activeTickets.find((t) => t.state === "In_Progress" || t.state === "Open") ??
      turn.ctx.activeTickets[0];
    if (!ticket) return;
    const isRework = ticket.ticketId.startsWith("RW");
    const extraNote = isRework
      ? `// Human rework applied: ${ticket.objective.replace(/\s+/g, " ").slice(0, 60)}\n`
      : "";
    turn.emit({
      kind: "usage",
      summary: "usage",
      data: { input_tokens: 3100, cached_input_tokens: 2540, output_tokens: 490 },
      tokens: 3590,
      costUsd: 0.011,
    });
    turn.writeFile(
      "src/auth/login.js",
      `${extraNote}export function validateLogin(user) {\n  if (typeof user !== "string") return false;\n  const trimmed = user.trim();\n  return trimmed.length > 0 && trimmed.length <= 64;\n}\n`,
    );
    const ver = await turn.callTool("run_verification", { mode: "unit" });
    if (ver.ok) {
      pendingReviews.push(ticket.ticketId);
      await turn.callTool("submit_work", {
        ticket_id: ticket.ticketId,
        summary: isRework ? "已按交付审阅意见完成 auth 返工并重验通过" : "完成登录空白与长度校验，隐藏测试通过",
        verification_ref: String(ver.data.verification_ref),
      });
    }
  });

  adapter.registerAgentHandler("dev-billing-1", async (turn) => {
    const ticket =
      turn.ctx.activeTickets.find((t) => t.state === "In_Progress" || t.state === "Open") ??
      turn.ctx.activeTickets[0];
    if (!ticket) return;
    const isRework = ticket.ticketId.startsWith("RW") || billingReviewCount > 0;
    turn.emit({
      kind: "usage",
      summary: "usage",
      data: { input_tokens: 2950, cached_input_tokens: 2420, output_tokens: 460 },
      tokens: 3410,
      costUsd: 0.010,
    });
    const code = isRework
      ? 'export function calcTotal(items) {\n  if (!Array.isArray(items)) return 0;\n  const sum = items.filter((n) => Number.isFinite(n) && n >= 0).reduce((a, b) => a + b, 0);\n  return Math.round(sum * 100) / 100;\n}\n'
      : 'export function calcTotal(items) {\n  const sum = items.reduce((a, b) => a + b, 0);\n  return Math.round(sum * 100) / 100;\n}\n';
    turn.writeFile("src/billing/invoice.js", code);
    const ver = await turn.callTool("run_verification", { mode: "unit" });
    if (ver.ok) {
      pendingReviews.push(ticket.ticketId);
      await turn.callTool("submit_work", {
        ticket_id: ticket.ticketId,
        summary: isRework
          ? "已补充数组类型校验与负数金额过滤，隐藏单测通过"
          : "完成账单两位小数精度处理，提交审查",
        verification_ref: String(ver.data.verification_ref),
      });
    }
  });

  adapter.registerAgentHandler("reviewer-1", async (turn) => {
    turn.emit({
      kind: "usage",
      summary: "usage",
      data: { input_tokens: 2100, cached_input_tokens: 1760, output_tokens: 260 },
      tokens: 2360,
      costUsd: 0.006,
    });
    const session = orchestrator.getSession(activeRunId);
    const inReview = session.store
      .listTickets(activeRunId)
      .filter((t) => t.state === "In_Review");
    for (const target of inReview) {
      if (target.moduleId === "billing" && billingReviewCount === 0) {
        billingReviewCount += 1;
        await turn.callTool("submit_review", {
          review_id: target.ticketId,
          verdict: "request_changes",
          comments: "请补充非数组入参保护，并过滤 NaN / 负数金额，避免异常账单污染汇总。",
        });
        continue;
      }
      await turn.callTool("submit_review", {
        review_id: target.ticketId,
        verdict: "approve",
        comments: `边界检查清晰、无越界改动，同意合入 (${target.moduleId ?? "module"})。`,
      });
    }
  });

  adapter.registerAgentHandler("qa-1", async (turn) => {
    const qaTicket = turn.ctx.activeTickets[0];
    if (!qaTicket) return;
    turn.emit({
      kind: "usage",
      summary: "usage",
      data: { input_tokens: 1650, cached_input_tokens: 1380, output_tokens: 210 },
      tokens: 1860,
      costUsd: 0.005,
    });
    await turn.callTool("signoff_qa", {
      ticket_id: qaTicket.ticketId,
      passed: true,
      summary: "隐藏全量验收与回归测试全部通过，可以进入交付前 PR 审阅。",
    });
  });

  const url = await server.startLocalConsole(options?.port ?? 47892);
  const started = await orchestrator.startRun({
    goal: "加固登录校验并补齐账单结算精度与负数防护（零成本交互演练）",
    repoRoot: repoDir,
    adapterOverride: adapter,
    autoDrain: false,
  });
  activeRunId = started.run.runId;
  await orchestrator.drainWithQaGate(orchestrator.getSession(activeRunId));
  const snapshot = orchestrator.getSnapshot(activeRunId);
  const roomUrl = `${url}/?tab=room`;

  if (options?.openBrowser ?? true) {
    openBrowserBestEffort(roomUrl);
  }

  return {
    url,
    roomUrl,
    runId: activeRunId,
    repoDir,
    snapshot,
    close: async () => {
      await server.close();
      removeDirRecursive(repoDir);
      removeDirRecursive(cfgDir);
    },
  };
}
