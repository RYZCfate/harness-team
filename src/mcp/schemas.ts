/** Strict Zod input schemas and JSON-Schema descriptors for all 12 MCP collaboration tools. */

import { z } from "zod";

export const ProposedModuleSchema = z
  .object({
    module_id: z.string().min(1),
    name: z.string().min(1),
    write_scope: z.array(z.string().min(1)).min(1),
    contract_paths: z.array(z.string().min(1)).default([]),
    depends_on: z.array(z.string().min(1)).default([]),
  })
  .strict();

export const ProposePlanInputSchema = z
  .object({
    summary: z.string().min(1),
    modules: z.array(ProposedModuleSchema).min(1),
    initial_tickets: z.array(z.record(z.string(), z.unknown())).default([]),
    verification_command: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .nullable()
      .optional(),
  })
  .strict();

export const DelegateInputSchema = z
  .object({
    to_agent: z.string().min(1),
    title: z.string().min(1),
    objective: z.string().min(1),
    expected_artifact: z.string().default(""),
    priority: z.number().int().default(0),
    module_id: z.string().min(1).nullable().optional(),
  })
  .strict();

export const AskInputSchema = z
  .object({
    to_agent: z.string().min(1),
    question: z.string().min(1),
    thread_id: z.string().min(1).nullable().optional(),
  })
  .strict();

export const ReplyInputSchema = z
  .object({
    thread_id: z.string().min(1),
    content: z.string().min(1),
    stance: z.enum(["neutral", "proposal", "agree", "disagree"]).default("neutral"),
    commit_sha: z.string().min(1).nullable().optional(),
  })
  .strict();

export const SubmitWorkInputSchema = z
  .object({
    ticket_id: z.string().min(1),
    summary: z.string().min(1),
    verification_ref: z.string().min(1),
    rationale: z.string().default(""),
  })
  .strict();

export const RequestReviewInputSchema = z
  .object({
    commit_sha: z.string().min(1),
    summary: z.string().min(1),
    ticket_id: z.string().min(1).nullable().optional(),
  })
  .strict();

export const SubmitReviewInputSchema = z
  .object({
    review_id: z.string().min(1),
    verdict: z.enum(["approve", "request_changes"]),
    comments: z.string().default(""),
  })
  .strict();

export const ReportBugInputSchema = z
  .object({
    target_module: z.string().min(1),
    title: z.string().min(1),
    repro_command: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
    log: z.string().default(""),
  })
  .strict();

export const ProposeContractChangeInputSchema = z
  .object({
    contract_path: z.string().min(1),
    diff_summary: z.string().min(1),
    rationale: z.string().min(1),
    affected_modules: z.array(z.string().min(1)).default([]),
  })
  .strict();

export const RunVerificationInputSchema = z
  .object({
    mode: z.enum(["unit", "integration", "build"]).default("unit"),
    command: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).nullable().optional(),
    ticket_id: z.string().min(1).nullable().optional(),
  })
  .strict();

export const WriteHandoffInputSchema = z
  .object({
    summary: z.string().min(1),
    next_steps: z.array(z.string()).default([]),
    open_questions: z.array(z.string()).default([]),
  })
  .strict();

export const SignoffQaInputSchema = z
  .object({
    ticket_id: z.string().min(1),
    passed: z.boolean(),
    summary: z.string().min(1),
    findings: z.string().default(""),
  })
  .strict();

export const EscalateToHumanInputSchema = z
  .object({
    reason: z.string().min(1),
    summary: z.string().min(1),
    options: z.array(z.string().min(1)).min(1),
    recommended: z.string().min(1).nullable().optional(),
    target_type: z.enum(["run", "thread", "ticket", "agent"]).default("agent"),
    target_id: z.string().min(1).nullable().optional(),
  })
  .strict();

export interface McpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

export const MCP_TOOL_DEFINITIONS: readonly McpToolDefinition[] = [
  {
    name: "propose_plan",
    description:
      "Architect proposes dynamic repository modules (disjoint write_scope) and initial tickets.",
    inputSchema: {
      type: "object",
      required: ["summary", "modules"],
      properties: {
        summary: { type: "string" },
        modules: {
          type: "array",
          items: {
            type: "object",
            required: ["module_id", "name", "write_scope"],
            properties: {
              module_id: { type: "string" },
              name: { type: "string" },
              write_scope: { type: "array", items: { type: "string" } },
              contract_paths: { type: "array", items: { type: "string" } },
              depends_on: { type: "array", items: { type: "string" } },
            },
          },
        },
        initial_tickets: { type: "array", items: { type: "object" } },
        verification_command: { type: "string" },
      },
    },
  },
  {
    name: "delegate",
    description: "Asynchronously delegate a task ticket to a teammate.",
    inputSchema: {
      type: "object",
      required: ["to_agent", "title", "objective"],
      properties: {
        to_agent: { type: "string" },
        title: { type: "string" },
        objective: { type: "string" },
        expected_artifact: { type: "string" },
        priority: { type: "integer" },
        module_id: { type: "string" },
      },
    },
  },
  {
    name: "ask",
    description: "Synchronously ask a teammate; returns SUSPEND_NOW_WRITE_HANDOFF.",
    inputSchema: {
      type: "object",
      required: ["to_agent", "question"],
      properties: {
        to_agent: { type: "string" },
        question: { type: "string" },
        thread_id: { type: "string" },
      },
    },
  },
  {
    name: "reply",
    description: "Reply to an existing thread and wake waiting teammates.",
    inputSchema: {
      type: "object",
      required: ["thread_id", "content"],
      properties: {
        thread_id: { type: "string" },
        content: { type: "string" },
        stance: { type: "string", enum: ["neutral", "proposal", "agree", "disagree"] },
        commit_sha: { type: "string" },
      },
    },
  },
  {
    name: "submit_work",
    description: "Audit changes physically via ScopeGuard, commit, and route to review/merge.",
    inputSchema: {
      type: "object",
      required: ["ticket_id", "summary", "verification_ref"],
      properties: {
        ticket_id: { type: "string" },
        summary: { type: "string" },
        verification_ref: { type: "string" },
        rationale: { type: "string" },
      },
    },
  },
  {
    name: "request_review",
    description: "Asynchronously request code review for a commit.",
    inputSchema: {
      type: "object",
      required: ["commit_sha", "summary"],
      properties: {
        commit_sha: { type: "string" },
        summary: { type: "string" },
        ticket_id: { type: "string" },
      },
    },
  },
  {
    name: "submit_review",
    description: "Submit reviewer verdict (approve or request_changes).",
    inputSchema: {
      type: "object",
      required: ["review_id", "verdict"],
      properties: {
        review_id: { type: "string" },
        verdict: { type: "string", enum: ["approve", "request_changes"] },
        comments: { type: "string" },
      },
    },
  },
  {
    name: "report_bug",
    description: "Report a bug with repro command through Bug Freshness Gate.",
    inputSchema: {
      type: "object",
      required: ["target_module", "title", "repro_command"],
      properties: {
        target_module: { type: "string" },
        title: { type: "string" },
        repro_command: { type: "string" },
        log: { type: "string" },
      },
    },
  },
  {
    name: "propose_contract_change",
    description: "Propose a shared contract change for consensus.",
    inputSchema: {
      type: "object",
      required: ["contract_path", "diff_summary", "rationale"],
      properties: {
        contract_path: { type: "string" },
        diff_summary: { type: "string" },
        rationale: { type: "string" },
        affected_modules: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "run_verification",
    description: "Run hidden full-tree Shadow Verification for your changes.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["unit", "integration", "build"] },
        command: { type: "string" },
        ticket_id: { type: "string" },
      },
    },
  },
  {
    name: "write_handoff",
    description: "Save handoff memory notes before exiting/suspending turn.",
    inputSchema: {
      type: "object",
      required: ["summary"],
      properties: {
        summary: { type: "string" },
        next_steps: { type: "array", items: { type: "string" } },
        open_questions: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "signoff_qa",
    description:
      "QA or verification specialist signs off on the latest integrated revision (pass -> allow delivery; fail -> keep open/report bugs).",
    inputSchema: {
      type: "object",
      required: ["ticket_id", "passed", "summary"],
      properties: {
        ticket_id: { type: "string" },
        passed: { type: "boolean" },
        summary: { type: "string" },
        findings: { type: "string" },
      },
    },
  },
  {
    name: "escalate_to_human",
    description: "Escalate a decision to the human developer.",
    inputSchema: {
      type: "object",
      required: ["reason", "summary", "options"],
      properties: {
        reason: { type: "string" },
        summary: { type: "string" },
        options: { type: "array", items: { type: "string" } },
        recommended: { type: "string" },
        target_type: { type: "string", enum: ["run", "thread", "ticket", "agent"] },
        target_id: { type: "string" },
      },
    },
  },
];

export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOL_DEFINITIONS.map((t) => t.name);
