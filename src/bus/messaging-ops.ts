/** CollaborationBus messaging operations: delegate, ask, reply, contract consensus, interject. */

import type { McpToolResponse, MessageStance } from "../domain/index.js";
import type { BusBase } from "./bus-base.js";
import { detectWaitCycle, shouldIncrementDebateRound } from "./guards.js";

export async function handleDelegate(
  bus: BusBase,
  input: {
    callerId: string;
    toAgent: string;
    title: string;
    objective: string;
    expectedArtifact?: string;
    priority?: number;
    moduleId?: string | null;
  },
): Promise<McpToolResponse> {
  const limited = bus.checkRateLimit(input.callerId);
  if (limited) return limited;

  const targetAgent = bus.store.getAgent(input.toAgent);
  const { revId, integrationSha, contractEpoch } = await bus.currentBaseline();
  const ticketId = bus.newId("T");
  const fullObjective = input.expectedArtifact
    ? `${input.objective}\nExpected artifact: ${input.expectedArtifact}`
    : input.objective;

  bus.store.createTicket({
    ticketId,
    runId: bus.runId,
    kind: "feature",
    title: input.title,
    objective: fullObjective,
    moduleId: input.moduleId ?? targetAgent.moduleId,
    creatorAgentId: input.callerId,
    assigneeAgentId: input.toAgent,
    basedOnRevId: revId,
    basedOnSha: integrationSha,
    contractEpoch,
    state: "Open",
    actor: input.callerId,
  });
  bus.transitionTicket(ticketId, "In_Progress", { actor: input.callerId });

  const threadId = await bus.openThreadAndNotify({
    kind: "question",
    topic: `Delegated: ${input.title}`,
    relatedTicketId: ticketId,
    senderId: input.callerId,
    recipientId: input.toAgent,
    messageKind: "delegate",
    stance: "proposal",
    content: `[${ticketId}] ${input.title}: ${fullObjective}`,
    basedOnRevId: revId,
    wakeTargets: [input.toAgent],
    wakeReason: `delegated:${ticketId}`,
  });

  return {
    ok: true,
    code: "DELEGATED",
    data: { ticket_id: ticketId, thread_id: threadId, based_on_rev: revId },
    directive: "CONTINUE",
  };
}

export async function handleAsk(
  bus: BusBase,
  input: { callerId: string; toAgent: string; question: string; threadId?: string | null },
): Promise<McpToolResponse> {
  const limited = bus.checkRateLimit(input.callerId);
  if (limited) return limited;

  bus.store.getAgent(input.toAgent);
  const { revId } = await bus.currentBaseline();

  let tid: string;
  if (!input.threadId) {
    tid = bus.newId("TH");
    bus.store.createThread({
      threadId: tid,
      runId: bus.runId,
      kind: "question",
      topic: input.question.slice(0, 120),
      maxRounds: bus.profile.policy.max_debate_rounds,
      actor: input.callerId,
    });
  } else {
    tid = bus.store.getThread(input.threadId).threadId;
  }

  const activeEdges = bus.store.listActiveWaitEdges(bus.runId);
  const cycle = detectWaitCycle(activeEdges, input.callerId, input.toAgent);
  if (cycle !== null) {
    const cycleSet = new Set(cycle);
    const deadlockedEdgeIds = activeEdges
      .filter((e) => cycleSet.has(e.waiterAgentId) && cycleSet.has(e.targetAgentId))
      .map((e) => e.edgeId);
    bus.store.markWaitEdgesState(bus.runId, deadlockedEdgeIds, "deadlocked", "bus");
    for (const member of [...cycleSet].sort()) {
      bus.transitionAgent(member, "Blocked_Human", { actor: "bus" });
    }
    const decisionId = bus.newId("D");
    bus.store.createHumanDecision({
      decisionId,
      runId: bus.runId,
      triggerReason: "deadlock_detected",
      targetType: "thread",
      targetId: tid,
      title: `Deadlock detected: ${cycle.join(" -> ")}`,
      summary: `Synchronous wait cycle detected when ${input.callerId} asked ${input.toAgent}.`,
      options: ["break_cycle_prioritize_caller", "reply_both_with_guidance"],
      evidence: { cycle: [...cycle], thread_id: tid, question: input.question },
      actor: "bus",
    });
    return {
      ok: false,
      code: "DEADLOCK_ESCALATED",
      data: { cycle: [...cycle], decision_id: decisionId, thread_id: tid },
      directive: "SUSPEND_NOW_WRITE_HANDOFF",
    };
  }

  bus.store.insertWaitEdge({
    runId: bus.runId,
    waiterAgentId: input.callerId,
    targetAgentId: input.toAgent,
    threadId: tid,
    actor: input.callerId,
  });
  bus.store.appendMessage({
    threadId: tid,
    runId: bus.runId,
    senderId: input.callerId,
    recipientId: input.toAgent,
    kind: "ask",
    stance: "neutral",
    content: input.question,
    basedOnRevId: revId,
  });
  bus.transitionAgent(input.callerId, "Waiting", { actor: input.callerId });
  await bus.notifyWake(input.toAgent, `asked:${tid}`);
  return {
    ok: true,
    code: "WAIT_REGISTERED",
    data: { thread_id: tid, waiting_on: input.toAgent, based_on_rev: revId },
    directive: "SUSPEND_NOW_WRITE_HANDOFF",
  };
}

export async function handleReply(
  bus: BusBase,
  input: {
    callerId: string;
    threadId: string;
    content: string;
    stance?: MessageStance;
    commitSha?: string | null;
  },
): Promise<McpToolResponse> {
  const stance: MessageStance = input.stance ?? "neutral";
  const thread = bus.store.getThread(input.threadId);
  const existingMsgs = bus.store.listThreadMessages(input.threadId);
  const { revId } = await bus.currentBaseline();

  const newRound =
    thread.debateRound + (shouldIncrementDebateRound(existingMsgs, input.callerId, stance) ? 1 : 0);
  const votes: Record<string, string> = { ...thread.votes };
  if (stance === "agree" || stance === "disagree") votes[input.callerId] = stance;

  bus.store.appendMessage({
    threadId: input.threadId,
    runId: bus.runId,
    senderId: input.callerId,
    recipientId: null,
    kind: "reply",
    stance,
    content: input.content,
    basedOnRevId: revId,
    commitSha: input.commitSha ?? null,
  });

  if (stance === "disagree" && newRound >= thread.maxRounds) {
    bus.store.updateThread(input.threadId, { state: "Escalated_Human", debateRound: newRound, votes });
    const participants = bus.extractAgentParticipants(existingMsgs, [input.callerId]);
    for (const aid of participants) {
      const ag = bus.store.getAgent(aid);
      if (ag.state === "Working" || ag.state === "Waiting") {
        bus.transitionAgent(aid, "Blocked_Human", { actor: "bus" });
      }
    }
    const decisionId = bus.newId("D");
    bus.store.createHumanDecision({
      decisionId,
      runId: bus.runId,
      triggerReason: "debate_exceeded",
      targetType: "thread",
      targetId: input.threadId,
      title: `Debate limit reached (${newRound}/${thread.maxRounds}): ${thread.topic}`,
      summary: `Thread ${input.threadId} did not converge after ${newRound} disagreement rounds.`,
      options: ["adopt_option_a", "adopt_option_b", "human_ruling", "grant_two_more_rounds"],
      evidence: {
        thread_id: input.threadId,
        debate_round: newRound,
        max_rounds: thread.maxRounds,
        participants,
      },
      actor: "bus",
    });
    return {
      ok: true,
      code: "DEBATE_ESCALATED",
      data: {
        thread_id: input.threadId,
        debate_round: newRound,
        max_rounds: thread.maxRounds,
        decision_id: decisionId,
      },
      directive: "SUSPEND_NOW_WRITE_HANDOFF",
    };
  }

  const reachedConsensus =
    stance === "agree" &&
    thread.requiredVoters.length > 0 &&
    thread.requiredVoters.every((v) => votes[v] === "agree");
  const newState = reachedConsensus ? "Consensus" : thread.state;
  bus.store.updateThread(input.threadId, { state: newState, debateRound: newRound, votes });

  const resolvedEdges = bus.store.resolveWaitEdgesForThread(
    bus.runId,
    input.threadId,
    input.callerId,
    input.callerId,
  );
  const woken: string[] = [];
  for (const edge of resolvedEdges) {
    if (bus.store.listAgentActiveWaits(bus.runId, edge.waiterAgentId).length === 0) {
      if (bus.store.getAgent(edge.waiterAgentId).state === "Waiting") {
        bus.transitionAgent(edge.waiterAgentId, "Idle", { actor: "bus" });
      }
      await bus.notifyWake(edge.waiterAgentId, `replied:${input.threadId}`);
      woken.push(edge.waiterAgentId);
    }
  }

  return {
    ok: true,
    code: "REPLIED",
    data: {
      thread_id: input.threadId,
      debate_round: newRound,
      max_rounds: thread.maxRounds,
      thread_state: newState,
      woken_agents: woken,
    },
    directive: "CONTINUE",
  };
}

export async function handleProposeContractChange(
  bus: BusBase,
  input: {
    callerId: string;
    contractPath: string;
    diffSummary: string;
    rationale: string;
    affectedModules: readonly string[];
  },
): Promise<McpToolResponse> {
  const { revId } = await bus.currentBaseline();
  const affectedSet = new Set(input.affectedModules);
  const voters = [
    ...new Set(
      bus.store
        .listAgents(bus.runId)
        .filter((a) => a.role === "architect" || (a.moduleId !== null && affectedSet.has(a.moduleId)))
        .map((a) => a.agentId),
    ),
  ].sort();

  const threadId = await bus.openThreadAndNotify({
    kind: "contract_consensus",
    topic: `Contract change: ${input.contractPath}`,
    requiredVoters: voters,
    senderId: input.callerId,
    recipientId: null,
    messageKind: "contract",
    stance: "proposal",
    content: `${input.contractPath}: ${input.diffSummary}\nRationale: ${input.rationale}`,
    basedOnRevId: revId,
    wakeTargets: voters.filter((v) => v !== input.callerId),
    wakeReason: "contract_proposal:{threadId}",
  });
  return {
    ok: true,
    code: "CONTRACT_PROPOSAL_OPENED",
    data: { thread_id: threadId, required_voters: voters, based_on_rev: revId },
    directive: "CONTINUE",
  };
}

export async function handleInterjectHuman(
  bus: BusBase,
  threadId: string | null | undefined,
  content: string,
  targetAgentId?: string | null,
): Promise<string> {
  const { revId } = await bus.currentBaseline();
  const targetAgent = typeof targetAgentId === "string" ? targetAgentId.trim() : "";

  if (targetAgent) {
    bus.store.getAgent(targetAgent);
    const topic = `定向指导：@${targetAgent}`;
    const existing = bus.store
      .listThreads(bus.runId)
      .find((t) => t.topic === topic && t.state === "Open");
    const directedThreadId = existing ? existing.threadId : bus.newId("TH");
    if (!existing) {
      bus.store.createThread({
        threadId: directedThreadId,
        runId: bus.runId,
        kind: "question",
        topic,
        maxRounds: bus.profile.policy.max_debate_rounds,
        actor: "human",
      });
    }
    bus.store.appendMessage({
      threadId: directedThreadId,
      runId: bus.runId,
      senderId: "human",
      recipientId: targetAgent,
      kind: "human_interject",
      stance: "neutral",
      content,
      basedOnRevId: revId,
    });
    const ag = bus.store.getAgent(targetAgent);
    if (ag.state === "Idle" || ag.state === "Waiting") {
      await bus.notifyWake(targetAgent, `human_direct:${directedThreadId}`);
    }
    return directedThreadId;
  }

  let targetThreadId = typeof threadId === "string" ? threadId.trim() : "";

  if (!targetThreadId || targetThreadId === "__team__") {
    const existingBroadcast = bus.store
      .listThreads(bus.runId)
      .find((t) => t.topic === "人类实时指导（全队广播）" && t.state === "Open");
    if (existingBroadcast) {
      targetThreadId = existingBroadcast.threadId;
    } else {
      targetThreadId = bus.newId("TH");
      bus.store.createThread({
        threadId: targetThreadId,
        runId: bus.runId,
        kind: "question",
        topic: "人类实时指导（全队广播）",
        maxRounds: bus.profile.policy.max_debate_rounds,
        actor: "human",
      });
    }
    bus.store.appendMessage({
      threadId: targetThreadId,
      runId: bus.runId,
      senderId: "human",
      recipientId: null,
      kind: "human_interject",
      stance: "neutral",
      content,
      basedOnRevId: revId,
    });
    for (const ag of bus.store.listAgents(bus.runId)) {
      if (ag.state === "Idle" || ag.state === "Waiting") {
        await bus.notifyWake(ag.agentId, `human_interject:${targetThreadId}`);
      }
    }
    return targetThreadId;
  }

  bus.store.getThread(targetThreadId);
  const msgs = bus.store.listThreadMessages(targetThreadId);
  bus.store.appendMessage({
    threadId: targetThreadId,
    runId: bus.runId,
    senderId: "human",
    recipientId: null,
    kind: "human_interject",
    stance: "neutral",
    content,
    basedOnRevId: revId,
  });
  for (const agentId of bus.extractAgentParticipants(msgs)) {
    await bus.notifyWake(agentId, `human_interject:${targetThreadId}`);
  }
  return targetThreadId;
}
