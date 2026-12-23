/** Thin MCP collaboration tool dispatcher binding caller identity strictly to turn_token. */

import type { McpToolCaller } from "../adapters/index.js";
import type { CollaborationBus } from "../bus/index.js";
import { BusError, type McpToolResponse } from "../domain/index.js";
import {
  AskInputSchema,
  DelegateInputSchema,
  EscalateToHumanInputSchema,
  ProposeContractChangeInputSchema,
  ProposePlanInputSchema,
  ReplyInputSchema,
  ReportBugInputSchema,
  RequestReviewInputSchema,
  RunVerificationInputSchema,
  SignoffQaInputSchema,
  SubmitReviewInputSchema,
  SubmitWorkInputSchema,
  WriteHandoffInputSchema,
} from "./schemas.js";
import type { TurnTokenRegistry } from "./token-registry.js";

export class McpCollaborationServer implements McpToolCaller {
  readonly bus: CollaborationBus;
  readonly tokens: TurnTokenRegistry;

  constructor(options: { bus: CollaborationBus; tokens: TurnTokenRegistry }) {
    this.bus = options.bus;
    this.tokens = options.tokens;
  }

  /** Resolve caller identity strictly from `turnToken`, validate payload, and dispatch to bus. */
  async callTool(
    turnToken: string,
    toolName: string,
    argumentsObj: Readonly<Record<string, unknown>>,
  ): Promise<McpToolResponse> {
    const identity = this.tokens.resolve(turnToken);
    const callerId = identity.agentId;

    switch (toolName) {
      case "propose_plan": {
        const p = ProposePlanInputSchema.parse(argumentsObj);
        return this.bus.proposePlan({
          callerId,
          summary: p.summary,
          modules: p.modules,
          initialTickets: p.initial_tickets,
          verificationCommand: p.verification_command ?? undefined,
        });
      }
      case "delegate": {
        const p = DelegateInputSchema.parse(argumentsObj);
        return this.bus.delegate({
          callerId,
          toAgent: p.to_agent,
          title: p.title,
          objective: p.objective,
          expectedArtifact: p.expected_artifact,
          priority: p.priority,
          moduleId: p.module_id,
        });
      }
      case "ask": {
        const p = AskInputSchema.parse(argumentsObj);
        return this.bus.ask({
          callerId,
          toAgent: p.to_agent,
          question: p.question,
          threadId: p.thread_id,
        });
      }
      case "reply": {
        const p = ReplyInputSchema.parse(argumentsObj);
        return this.bus.reply({
          callerId,
          threadId: p.thread_id,
          content: p.content,
          stance: p.stance,
          commitSha: p.commit_sha,
        });
      }
      case "submit_work": {
        const p = SubmitWorkInputSchema.parse(argumentsObj);
        return this.bus.submitWork({
          callerId,
          ticketId: p.ticket_id,
          summary: p.summary,
          verificationRef: p.verification_ref,
          rationale: p.rationale,
        });
      }
      case "request_review": {
        const p = RequestReviewInputSchema.parse(argumentsObj);
        return this.bus.requestReview({
          callerId,
          commitSha: p.commit_sha,
          summary: p.summary,
          ticketId: p.ticket_id,
        });
      }
      case "submit_review": {
        const p = SubmitReviewInputSchema.parse(argumentsObj);
        return this.bus.submitReview({
          callerId,
          reviewId: p.review_id,
          verdict: p.verdict,
          comments: p.comments,
        });
      }
      case "report_bug": {
        const p = ReportBugInputSchema.parse(argumentsObj);
        return this.bus.reportBug({
          callerId,
          targetModule: p.target_module,
          title: p.title,
          reproCommand: p.repro_command,
          log: p.log,
        });
      }
      case "propose_contract_change": {
        const p = ProposeContractChangeInputSchema.parse(argumentsObj);
        return this.bus.proposeContractChange({
          callerId,
          contractPath: p.contract_path,
          diffSummary: p.diff_summary,
          rationale: p.rationale,
          affectedModules: p.affected_modules,
        });
      }
      case "run_verification": {
        const p = RunVerificationInputSchema.parse(argumentsObj);
        return this.bus.runVerification({
          callerId,
          mode: p.mode,
          command: p.command,
          ticketId: p.ticket_id,
        });
      }
      case "write_handoff": {
        const p = WriteHandoffInputSchema.parse(argumentsObj);
        return this.bus.writeHandoff({
          callerId,
          summary: p.summary,
          nextSteps: p.next_steps,
          openQuestions: p.open_questions,
        });
      }
      case "signoff_qa": {
        const p = SignoffQaInputSchema.parse(argumentsObj);
        return this.bus.signoffQa({
          callerId,
          ticketId: p.ticket_id,
          passed: p.passed,
          summary: p.summary,
          findings: p.findings,
        });
      }
      case "escalate_to_human": {
        const p = EscalateToHumanInputSchema.parse(argumentsObj);
        return this.bus.escalateToHuman({
          callerId,
          reason: p.reason,
          summary: p.summary,
          options: p.options,
          recommended: p.recommended,
          targetType: p.target_type,
          targetId: p.target_id,
        });
      }
      default:
        throw new BusError(`Unknown MCP tool: ${toolName}`);
    }
  }
}
