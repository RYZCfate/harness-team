/** CollaborationBus facade & human decision resolution handlers. */

import type { HumanDecisionRecord } from "../domain/index.js";
import { BusBase } from "./bus-base.js";
import {
  handleAsk,
  handleDelegate,
  handleInterjectHuman,
  handleProposeContractChange,
  handleReply,
} from "./messaging-ops.js";
import {
  handleReportBug,
  handleRequestReview,
  handleSignoffQa,
  handleSubmitReview,
} from "./review-bug-ops.js";
import { validateTicketTransition } from "./state-machine.js";
import { handleProposePlan, handleRunVerification, handleSubmitWork } from "./work-ops.js";

export class CollaborationBus extends BusBase {
  delegate(input: Parameters<typeof handleDelegate>[1]) {
    return handleDelegate(this, input);
  }
  ask(input: Parameters<typeof handleAsk>[1]) {
    return handleAsk(this, input);
  }
  reply(input: Parameters<typeof handleReply>[1]) {
    return handleReply(this, input);
  }
  proposeContractChange(input: Parameters<typeof handleProposeContractChange>[1]) {
    return handleProposeContractChange(this, input);
  }
  interjectHuman(
    threadId: string | null | undefined,
    content: string,
    targetAgentId?: string | null,
  ) {
    return handleInterjectHuman(this, threadId, content, targetAgentId);
  }
  proposePlan(input: Parameters<typeof handleProposePlan>[1]) {
    return handleProposePlan(this, input);
  }
  runVerification(input: Parameters<typeof handleRunVerification>[1]) {
    return handleRunVerification(this, input);
  }
  submitWork(input: Parameters<typeof handleSubmitWork>[1]) {
    return handleSubmitWork(this, input);
  }
  requestReview(input: Parameters<typeof handleRequestReview>[1]) {
    return handleRequestReview(this, input);
  }
  submitReview(input: Parameters<typeof handleSubmitReview>[1]) {
    return handleSubmitReview(this, input);
  }
  reportBug(input: Parameters<typeof handleReportBug>[1]) {
    return handleReportBug(this, input);
  }
  signoffQa(input: Parameters<typeof handleSignoffQa>[1]) {
    return handleSignoffQa(this, input);
  }

  /** Apply human ruling atomically, unblock affected entities, and trigger wakeups. */
  async resolveHumanDecision(input: {
    decisionId: string;
    chosenOption: string;
    humanGuidance?: string | null;
  }): Promise<HumanDecisionRecord> {
    const resolved = this.store.resolveHumanDecision(
      input.decisionId,
      input.chosenOption,
      input.humanGuidance ?? null,
      "human",
    );
    const guidance = input.humanGuidance ?? `Human chose option: ${input.chosenOption}`;
    const { revId } = await this.currentBaseline();

    switch (resolved.triggerReason) {
      case "fix_retries_exceeded":
      case "scope_violation":
        await this.resolveTicketOrAgentDecision(resolved, input.chosenOption, guidance);
        break;
      case "debate_exceeded":
        await this.resolveDebateDecision(resolved, input.chosenOption, guidance, revId);
        break;
      case "deadlock_detected":
        await this.resolveDeadlockDecision(resolved, input.chosenOption, guidance, revId);
        break;
      case "agent_escalated":
        await this.unblockAndWakeAgent(
          String(resolved.evidence.caller_id ?? resolved.targetId),
          `decision:${resolved.decisionId}`,
        );
        break;
      case "budget_exceeded":
        if (input.chosenOption !== "stop_run") {
          this.store.updateRunStatus(this.runId, "running", "human");
        }
        break;
      case "plan_approval":
        await this.resolvePlanDecision(resolved, input.chosenOption, guidance, revId);
        break;
    }

    return resolved;
  }

  private async resolveTicketOrAgentDecision(
    resolved: HumanDecisionRecord,
    chosenOption: string,
    guidance: string,
  ): Promise<void> {
    if (resolved.targetType === "agent") {
      await this.unblockAndWakeAgent(resolved.targetId, `decision:${resolved.decisionId}`);
      return;
    }
    const ticket = this.store.getTicket(resolved.targetId);
    const cancel = chosenOption === "cancel_ticket" || chosenOption === "abort";
    const targetState = cancel ? "Cancelled" : "In_Progress";
    validateTicketTransition(ticket.state, targetState);
    this.store.updateTicketHumanGuidance(ticket.ticketId, guidance, targetState, !cancel, "human");
    await this.unblockAndWakeAgent(ticket.assigneeAgentId, `decision:${resolved.decisionId}`);
  }

  private async resolveDebateDecision(
    resolved: HumanDecisionRecord,
    chosenOption: string,
    guidance: string,
    revId: number,
  ): Promise<void> {
    const threadId = resolved.targetId;
    this.store.updateThread(
      threadId,
      chosenOption === "grant_two_more_rounds"
        ? { state: "Open", debateRound: 0, actor: "human" }
        : { state: "Resolved_Human", actor: "human" },
    );
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: "human",
      recipientId: null,
      kind: "human_interject",
      stance: "neutral",
      content: `[HUMAN RULING: ${chosenOption}] ${guidance}`,
      basedOnRevId: revId,
    });
    const participants = Array.isArray(resolved.evidence.participants)
      ? resolved.evidence.participants.map(String)
      : [];
    for (const aid of participants) {
      await this.unblockAndWakeAgent(aid, `decision:${resolved.decisionId}`);
    }
  }

  private async resolveDeadlockDecision(
    resolved: HumanDecisionRecord,
    chosenOption: string,
    guidance: string,
    revId: number,
  ): Promise<void> {
    const cycle = Array.isArray(resolved.evidence.cycle)
      ? [...new Set(resolved.evidence.cycle.map(String))].sort()
      : [];
    const activeEdges = this.store.listActiveWaitEdges(this.runId);
    if (activeEdges.length > 0) {
      this.store.markWaitEdgesState(
        this.runId,
        activeEdges.map((e) => e.edgeId),
        "cancelled",
        "human",
      );
    }
    this.store.appendMessage({
      threadId: resolved.targetId,
      runId: this.runId,
      senderId: "human",
      recipientId: null,
      kind: "human_interject",
      stance: "neutral",
      content: `[DEADLOCK RESOLVED: ${chosenOption}] ${guidance}`,
      basedOnRevId: revId,
    });
    for (const aid of cycle) {
      await this.unblockAndWakeAgent(aid, `decision:${resolved.decisionId}`);
    }
  }

  private async resolvePlanDecision(
    resolved: HumanDecisionRecord,
    chosenOption: string,
    guidance: string,
    revId: number,
  ): Promise<void> {
    this.store.updateRunStatus(this.runId, "running", "human");
    const architects = this.store.listAgents(this.runId).filter((a) => a.role === "architect");

    if (chosenOption === "reject_plan") {
      const threadId = this.newId("TH");
      this.store.createThread({
        threadId,
        runId: this.runId,
        kind: "question",
        topic: `Plan revision requested (${resolved.decisionId})`,
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: "human",
      });
      for (const arch of architects) {
        this.store.appendMessage({
          threadId,
          runId: this.runId,
          senderId: "human",
          recipientId: arch.agentId,
          kind: "human_interject",
          stance: "disagree",
          content: `[PLAN REJECTED] Please revise and re-call propose_plan. Guidance: ${guidance}`,
          basedOnRevId: revId,
        });
        await this.unblockAndWakeAgent(arch.agentId, `plan_rejected:${resolved.decisionId}`);
      }
      return;
    }

    const initialTickets = Array.isArray(resolved.evidence.initial_tickets)
      ? (resolved.evidence.initial_tickets as Record<string, unknown>[])
      : [];
    if (this.onPlanApproved) await this.onPlanApproved(initialTickets);
    for (const arch of architects) {
      if (initialTickets.length === 0) {
        await this.unblockAndWakeAgent(arch.agentId, `plan_approved:${resolved.decisionId}`);
      } else if (arch.state === "Blocked_Human") {
        this.transitionAgent(arch.agentId, "Idle", { actor: "human" });
      }
    }
  }
}
