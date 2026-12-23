/** CollaborationBus messaging operations: delegate, ask, reply, contract consensus, interject. */

import { RateLimitError, type McpToolResponse, type MessageStance } from "../domain/index.js";
import { BusBase } from "./bus-base.js";
import { detectWaitCycle, shouldIncrementDebateRound } from "./guards.js";

export class MessagingOpsBus extends BusBase {
  /** Async delegation: create provenance-stamped ticket, wake callee, caller continues. */
  async delegate(input: {
    callerId: string;
    toAgent: string;
    title: string;
    objective: string;
    expectedArtifact?: string;
    priority?: number;
    moduleId?: string | null;
  }): Promise<McpToolResponse> {
    try {
      this.rateLimiter.checkAndRecord(input.callerId);
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { ok: false, code: "RATE_LIMITED", data: { error: err.message }, directive: "CONTINUE" };
      }
      throw err;
    }

    const targetAgent = this.store.getAgent(input.toAgent);
    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const ticketId = this.newId("T");
    const threadId = this.newId("TH");

    const fullObjective = input.expectedArtifact
      ? `${input.objective}\nExpected artifact: ${input.expectedArtifact}`
      : input.objective;

    this.store.createTicket({
      ticketId,
      runId: this.runId,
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
    this.transitionTicket(ticketId, "In_Progress", { actor: input.callerId });

    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "question",
      topic: `Delegated: ${input.title}`,
      relatedTicketId: ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: input.toAgent,
      kind: "delegate",
      stance: "proposal",
      content: `[${ticketId}] ${input.title}: ${fullObjective}`,
      basedOnRevId: revId,
    });

    await this.notifyWake(input.toAgent, `delegated:${ticketId}`);
    return {
      ok: true,
      code: "DELEGATED",
      data: { ticket_id: ticketId, thread_id: threadId, based_on_rev: revId },
      directive: "CONTINUE",
    };
  }

  /** Sync inquiry: run DFS cycle check, record wait edge, wake callee, return SUSPEND_NOW. */
  async ask(input: {
    callerId: string;
    toAgent: string;
    question: string;
    threadId?: string | null;
  }): Promise<McpToolResponse> {
    try {
      this.rateLimiter.checkAndRecord(input.callerId);
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { ok: false, code: "RATE_LIMITED", data: { error: err.message }, directive: "CONTINUE" };
      }
      throw err;
    }

    this.store.getAgent(input.toAgent);
    const { revId } = await this.currentBaseline();

    let tid: string;
    if (!input.threadId) {
      tid = this.newId("TH");
      this.store.createThread({
        threadId: tid,
        runId: this.runId,
        kind: "question",
        topic: input.question.slice(0, 120),
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: input.callerId,
      });
    } else {
      tid = this.store.getThread(input.threadId).threadId;
    }

    const activeEdges = this.store.listActiveWaitEdges(this.runId);
    const cycle = detectWaitCycle(activeEdges, input.callerId, input.toAgent);
    if (cycle !== null) {
      const cycleSet = new Set(cycle);
      const deadlockedEdgeIds = activeEdges
        .filter((e) => cycleSet.has(e.waiterAgentId) && cycleSet.has(e.targetAgentId))
        .map((e) => e.edgeId);
      this.store.markWaitEdgesState(this.runId, deadlockedEdgeIds, "deadlocked", "bus");
      for (const member of [...cycleSet].sort()) {
        this.transitionAgent(member, "Blocked_Human", { actor: "bus" });
      }

      const decisionId = this.newId("D");
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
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

    this.store.insertWaitEdge({
      runId: this.runId,
      waiterAgentId: input.callerId,
      targetAgentId: input.toAgent,
      threadId: tid,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId: tid,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: input.toAgent,
      kind: "ask",
      stance: "neutral",
      content: input.question,
      basedOnRevId: revId,
    });
    this.transitionAgent(input.callerId, "Waiting", { actor: input.callerId });
    await this.notifyWake(input.toAgent, `asked:${tid}`);
    return {
      ok: true,
      code: "WAIT_REGISTERED",
      data: { thread_id: tid, waiting_on: input.toAgent, based_on_rev: revId },
      directive: "SUSPEND_NOW_WRITE_HANDOFF",
    };
  }

  /** Post reply, enforce debate round circuit breaker, resolve waits, and wake waiters. */
  async reply(input: {
    callerId: string;
    threadId: string;
    content: string;
    stance?: MessageStance;
    commitSha?: string | null;
  }): Promise<McpToolResponse> {
    const stance: MessageStance = input.stance ?? "neutral";
    const thread = this.store.getThread(input.threadId);
    const existingMsgs = this.store.listThreadMessages(input.threadId);
    const { revId } = await this.currentBaseline();

    const increment = shouldIncrementDebateRound(existingMsgs, input.callerId, stance);
    const newRound = thread.debateRound + (increment ? 1 : 0);
    const votes: Record<string, string> = { ...thread.votes };
    if (stance === "agree" || stance === "disagree") {
      votes[input.callerId] = stance;
    }

    this.store.appendMessage({
      threadId: input.threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: null,
      kind: "reply",
      stance,
      content: input.content,
      basedOnRevId: revId,
      commitSha: input.commitSha ?? null,
    });

    if (stance === "disagree" && newRound >= thread.maxRounds) {
      this.store.updateThread(input.threadId, {
        state: "Escalated_Human",
        debateRound: newRound,
        votes,
      });
      const participants = new Set<string>(
        existingMsgs
          .map((m) => m.senderId)
          .filter((id) => id !== "human" && id !== "system"),
      );
      participants.add(input.callerId);
      for (const aid of [...participants].sort()) {
        const ag = this.store.getAgent(aid);
        if (ag.state === "Working" || ag.state === "Waiting") {
          this.transitionAgent(aid, "Blocked_Human", { actor: "bus" });
        }
      }

      const decisionId = this.newId("D");
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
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
          participants: [...participants].sort(),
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

    let newState = thread.state;
    if (
      stance === "agree" &&
      thread.requiredVoters.length > 0 &&
      thread.requiredVoters.every((v) => votes[v] === "agree")
    ) {
      newState = "Consensus";
    }

    this.store.updateThread(input.threadId, { state: newState, debateRound: newRound, votes });

    const resolvedEdges = this.store.resolveWaitEdgesForThread(
      this.runId,
      input.threadId,
      input.callerId,
      input.callerId,
    );
    const woken: string[] = [];
    for (const edge of resolvedEdges) {
      const remaining = this.store.listAgentActiveWaits(this.runId, edge.waiterAgentId);
      if (remaining.length === 0) {
        const waiter = this.store.getAgent(edge.waiterAgentId);
        if (waiter.state === "Waiting") {
          this.transitionAgent(edge.waiterAgentId, "Idle", { actor: "bus" });
        }
        await this.notifyWake(edge.waiterAgentId, `replied:${input.threadId}`);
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

  /** Open a contract consensus thread requiring architect + affected module owners. */
  async proposeContractChange(input: {
    callerId: string;
    contractPath: string;
    diffSummary: string;
    rationale: string;
    affectedModules: readonly string[];
  }): Promise<McpToolResponse> {
    const { revId } = await this.currentBaseline();
    const agents = this.store.listAgents(this.runId);
    const affectedSet = new Set(input.affectedModules);
    const voters = [
      ...new Set(
        agents
          .filter((a) => a.role === "architect" || (a.moduleId !== null && affectedSet.has(a.moduleId)))
          .map((a) => a.agentId),
      ),
    ].sort();

    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "contract_consensus",
      topic: `Contract change: ${input.contractPath}`,
      maxRounds: this.profile.policy.max_debate_rounds,
      requiredVoters: voters,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: null,
      kind: "contract",
      stance: "proposal",
      content: `${input.contractPath}: ${input.diffSummary}\nRationale: ${input.rationale}`,
      basedOnRevId: revId,
    });

    for (const voter of voters) {
      if (voter !== input.callerId) {
        await this.notifyWake(voter, `contract_proposal:${threadId}`);
      }
    }
    return {
      ok: true,
      code: "CONTRACT_PROPOSAL_OPENED",
      data: { thread_id: threadId, required_voters: voters, based_on_rev: revId },
      directive: "CONTINUE",
    };
  }

  /** Allow human developer to interject in any thread and wake active participants. */
  async interjectHuman(threadId: string, content: string): Promise<void> {
    this.store.getThread(threadId);
    const msgs = this.store.listThreadMessages(threadId);
    const { revId } = await this.currentBaseline();
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: "human",
      recipientId: null,
      kind: "human_interject",
      stance: "neutral",
      content,
      basedOnRevId: revId,
    });
    const participants = [
      ...new Set(msgs.map((m) => m.senderId).filter((id) => id !== "human" && id !== "system")),
    ].sort();
    for (const agentId of participants) {
      await this.notifyWake(agentId, `human_interject:${threadId}`);
    }
  }
}
