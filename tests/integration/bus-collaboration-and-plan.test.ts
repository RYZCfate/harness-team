import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { CollaborationBus } from "../../src/bus/index.js";
import { TeamProfileSchema } from "../../src/domain/index.js";
import {
  WorktreeManager,
  ensureIntegrationBranch,
  ensureRuntimeExcluded,
} from "../../src/git-plane/index.js";
import { renderWhiteboxTimelineMarkdown } from "../../src/scheduler/index.js";
import { Database, StateRepository } from "../../src/storage/index.js";
import { createRealGitRepo, type RepoFixture } from "../helpers/git-fixture.js";

const fixtures: RepoFixture[] = [];
const openDbs: Database[] = [];

afterEach(() => {
  while (openDbs.length > 0) {
    openDbs.pop()!.close();
  }
  while (fixtures.length > 0) {
    fixtures.pop()!.cleanup();
  }
});

async function setupBusFixture(prefix: string, maxDebateRounds = 2) {
  const repo = await createRealGitRepo(prefix);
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
    policy: {
      max_debate_rounds: maxDebateRounds,
      require_plan_approval: true,
    },
  });

  store.createRun({
    runId: "run-bus",
    goal: "Build modular auth & billing",
    repoRoot: repo.dir,
    sourceBranch,
    sourceHeadSha,
    status: "running",
    profileSnapshot: JSON.stringify(profile),
  });

  store.createAgent({
    agentId: "architect-1",
    runId: "run-bus",
    role: "architect",
    slotId: "mock",
    writeScope: ["contracts/**"],
    lastGreenSha: integrationSha,
  });
  store.createAgent({
    agentId: "dev-auth-1",
    runId: "run-bus",
    role: "developer",
    moduleId: "auth",
    slotId: "mock",
    writeScope: ["src/auth/**"],
    lastGreenSha: integrationSha,
  });
  store.createAgent({
    agentId: "dev-billing-1",
    runId: "run-bus",
    role: "developer",
    moduleId: "billing",
    slotId: "mock",
    writeScope: ["src/billing/**"],
    lastGreenSha: integrationSha,
  });

  const woken: { agentId: string; reason: string }[] = [];
  const bus = new CollaborationBus({
    repoRoot: repo.dir,
    runId: "run-bus",
    store,
    profile,
    worktrees: new WorktreeManager(repo.runner),
    runner: repo.runner,
    onWakeAgent: (agentId, reason) => {
      woken.push({ agentId, reason });
    },
  });

  return { repo, store, bus, woken };
}

describe("CollaborationBus: plan overlap check, reject_plan re-wake, deadlock & debate", () => {
  it("statically rejects overlapping module scopes in propose_plan and re-wakes architect on reject_plan", async () => {
    const { store, bus, woken } = await setupBusFixture("bus-plan");

    // 1. Overlapping write_scope must be rejected immediately.
    const badPlan = await bus.proposePlan({
      callerId: "architect-1",
      summary: "Overlapping modules",
      modules: [
        { module_id: "auth", name: "Auth", write_scope: ["src/shared/**", "src/auth/**"] },
        { module_id: "billing", name: "Billing", write_scope: ["src/shared/utils/**"] },
      ],
    });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.code).toBe("MODULE_SCOPE_OVERLAP");
    expect(store.listOpenDecisions("run-bus")).toHaveLength(0);

    // 2. Disjoint plan succeeds and awaits human approval.
    const okPlan = await bus.proposePlan({
      callerId: "architect-1",
      summary: "Disjoint auth & billing modules",
      modules: [
        { module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] },
        { module_id: "billing", name: "Billing", write_scope: ["src/billing/**"] },
      ],
    });
    expect(okPlan.ok).toBe(true);
    expect(okPlan.code).toBe("PLAN_AWAITING_APPROVAL");
    expect(store.getRun("run-bus").status).toBe("awaiting_plan");

    const decisionId = String(okPlan.data.decision_id);

    // 3. Human rejects plan with guidance -> run resumes and architect-1 is woken with feedback!
    await bus.resolveHumanDecision({
      decisionId,
      chosenOption: "reject_plan",
      humanGuidance: "Split shared types into a separate core module.",
    });
    expect(store.getRun("run-bus").status).toBe("running");
    expect(woken.some((w) => w.agentId === "architect-1" && w.reason.startsWith("plan_rejected:"))).toBe(true);

    const unread = store.listUnreadMessages("run-bus", "architect-1");
    expect(unread.some((m) => m.content.includes("Split shared types"))).toBe(true);
  });

  it("handles zero-cost ask/reply suspend-wake, detects A<->B deadlock, and escalates debates", async () => {
    const { store, bus, woken } = await setupBusFixture("bus-deadlock-debate", 2);

    // Simulate dev-auth-1 and dev-billing-1 both Working.
    store.setAgentTurnState("dev-auth-1", { state: "Working", activeRunToken: "tok-a" });
    store.setAgentTurnState("dev-billing-1", { state: "Working", activeRunToken: "tok-b" });

    // 1. dev-auth-1 asks dev-billing-1 -> SUSPEND_NOW_WRITE_HANDOFF + Waiting.
    const ask1 = await bus.ask({
      callerId: "dev-auth-1",
      toAgent: "dev-billing-1",
      question: "What currency format should invoice return?",
    });
    expect(ask1.ok).toBe(true);
    expect(ask1.directive).toBe("SUSPEND_NOW_WRITE_HANDOFF");
    expect(store.getAgent("dev-auth-1").state).toBe("Waiting");
    const threadId = String(ask1.data.thread_id);

    // 2. Deadlock injection: dev-billing-1 synchronously asks dev-auth-1 back!
    const deadlock = await bus.ask({
      callerId: "dev-billing-1",
      toAgent: "dev-auth-1",
      question: "What userId type does login return?",
      threadId,
    });
    expect(deadlock.ok).toBe(false);
    expect(deadlock.code).toBe("DEADLOCK_ESCALATED");
    expect(store.getAgent("dev-auth-1").state).toBe("Blocked_Human");
    expect(store.getAgent("dev-billing-1").state).toBe("Blocked_Human");

    // 3. Human resolves deadlock -> both agents unblocked & woken.
    await bus.resolveHumanDecision({
      decisionId: String(deadlock.data.decision_id),
      chosenOption: "reply_both_with_guidance",
      humanGuidance: "Use ISO currency strings and UUID userIds.",
    });
    expect(store.getAgent("dev-auth-1").state).toBe("Idle");
    expect(store.getAgent("dev-billing-1").state).toBe("Idle");
    expect(woken.filter((w) => w.reason.startsWith("decision:")).length).toBeGreaterThanOrEqual(2);

    // 4. Debate escalation after max_debate_rounds=2 opposing disagreements.
    const r1 = await bus.reply({
      callerId: "dev-auth-1",
      threadId,
      content: "Proposal: return cents as integer.",
      stance: "proposal",
    });
    expect(r1.code).toBe("REPLIED");
    const r2 = await bus.reply({
      callerId: "dev-billing-1",
      threadId,
      content: "Disagree: float dollars is simpler.",
      stance: "disagree",
    });
    expect(r2.code).toBe("REPLIED");
    const r3 = await bus.reply({
      callerId: "dev-auth-1",
      threadId,
      content: "Disagree: floats cause rounding bugs.",
      stance: "disagree",
    });
    expect(r3.code).toBe("DEBATE_ESCALATED");
    expect(store.getThread(threadId).state).toBe("Escalated_Human");

    // 5. White-box timeline Markdown contains full readable discussion & human rulings.
    const md = renderWhiteboxTimelineMarkdown(store, "run-bus");
    expect(md).toContain("AI Team 实时协作白盒时间线");
    expect(md).toContain("Use ISO currency strings");
    expect(md).toContain("floats cause rounding bugs");
  });
});
