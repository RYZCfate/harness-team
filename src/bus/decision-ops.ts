/** Human decision resolution handlers (including TS v2 `reject_plan` architect re-wake). */

import type { HumanDecisionRecord } from "../domain/index.js";
import { validateTicketTransition } from "./state-machine.js";
import { WorkOpsBus } from "./work-ops.js";

export class CollaborationBus extends WorkOpsBus {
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

    if (
      resolved.triggerReason === "fix_retries_exceeded" ||
      resolved.triggerReason === "scope_violation"
    ) {
      if (resolved.targetType === "agent") {
        await this.unblockAndWakeAgent(resolved.targetId, `decision:${input.decisionId}`);
      } else {
        const ticket = this.store.getTicket(resolved.targetId);
        if (input.chosenOption === "cancel_ticket" || input.chosenOption === "abort") {
          validateTicketTransition(ticket.state, "Cancelled");
          this.store.updateTicketHumanGuidance(ticket.ticketId, guidance, "Cancelled", false, "human");
        } else {
          validateTicketTransition(ticket.state, "In_Progress");
          this.store.updateTicketHumanGuidance(ticket.ticketId, guidance, "In_Progress", true, "human");
        }
        await this.unblockAndWakeAgent(ticket.assigneeAgentId, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "debate_exceeded") {
      const threadId = resolved.targetId;
      if (input.chosenOption === "grant_two_more_rounds") {
        this.store.updateThread(threadId, { state: "Open", debateRound: 0, actor: "human" });
      } else {
        this.store.updateThread(threadId, { state: "Resolved_Human", actor: "human" });
      }
      this.store.appendMessage({
        threadId,
        runId: this.runId,
        senderId: "human",
        recipientId: null,
        kind: "human_interject",
        stance: "neutral",
        content: `[HUMAN RULING: ${input.chosenOption}] ${guidance}`,
        basedOnRevId: revId,
      });
      const participants = Array.isArray(resolved.evidence.participants)
        ? resolved.evidence.participants.map(String)
        : [];
      for (const aid of participants) {
        await this.unblockAndWakeAgent(aid, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "deadlock_detected") {
      const threadId = resolved.targetId;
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
        threadId,
        runId: this.runId,
        senderId: "human",
        recipientId: null,
        kind: "human_interject",
        stance: "neutral",
        content: `[DEADLOCK RESOLVED: ${input.chosenOption}] ${guidance}`,
        basedOnRevId: revId,
      });
      for (const aid of cycle) {
        await this.unblockAndWakeAgent(aid, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "agent_escalated") {
      const caller = String(resolved.evidence.caller_id ?? resolved.targetId);
      await this.unblockAndWakeAgent(caller, `decision:${input.decisionId}`);
    } else if (resolved.triggerReason === "budget_exceeded") {
      if (input.chosenOption !== "stop_run") {
        this.store.updateRunStatus(this.runId, "running", "human");
      }
    } else if (resolved.triggerReason === "plan_approval") {
      this.store.updateRunStatus(this.runId, "running", "human");
      const architects = this.store.listAgents(this.runId).filter((a) => a.role === "architect");

      if (input.chosenOption === "reject_plan") {
        // TS v2 upgrade: inject human feedback and re-wake architect to revise the module plan.
        const threadId = this.newId("TH");
        this.store.createThread({
          threadId,
          runId: this.runId,
          kind: "question",
          topic: `Plan revision requested (${input.decisionId})`,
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
          await this.unblockAndWakeAgent(arch.agentId, `plan_rejected:${input.decisionId}`);
        }
      } else {
        const initialTickets = Array.isArray(resolved.evidence.initial_tickets)
          ? (resolved.evidence.initial_tickets as Record<string, unknown>[])
          : [];
        if (this.onPlanApproved) {
          await this.onPlanApproved(initialTickets);
        }
        if (initialTickets.length === 0) {
          for (const arch of architects) {
            await this.unblockAndWakeAgent(arch.agentId, `plan_approved:${input.decisionId}`);
          }
        } else {
          for (const arch of architects) {
            if (arch.state === "Blocked_Human") {
              this.transitionAgent(arch.agentId, "Idle", { actor: "human" });
            }
          }
        }
      }
    }

    return resolved;
  }

  private async unblockAndWakeAgent(agentId: string, reason: string): Promise<void> {
    const agent = this.store.getAgent(agentId);
    if (agent.state === "Blocked_Human") {
      this.transitionAgent(agentId, "Idle", { actor: "human" });
    }
    await this.notifyWake(agentId, reason);
  }
}
