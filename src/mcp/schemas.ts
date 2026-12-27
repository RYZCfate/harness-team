/** Strict Zod input schemas and derived JSON-Schema descriptors for all 13 MCP collaboration tools. */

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

function unwrapZod(schema: z.ZodTypeAny): { inner: z.ZodTypeAny; optional: boolean } {
  let cur: z.ZodTypeAny = schema;
  let optional = false;
  while (true) {
    if (cur instanceof z.ZodOptional || cur instanceof z.ZodDefault) {
      optional = true;
      cur = cur._def.innerType as z.ZodTypeAny;
    } else if (cur instanceof z.ZodNullable) {
      cur = cur._def.innerType as z.ZodTypeAny;
    } else {
      break;
    }
  }
  return { inner: cur, optional };
}

function zodToJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const { inner } = unwrapZod(schema);
  if (inner instanceof z.ZodString) return { type: "string" };
  if (inner instanceof z.ZodBoolean) return { type: "boolean" };
  if (inner instanceof z.ZodNumber) {
    const isInt = inner._def.checks.some((c: { kind: string }) => c.kind === "int");
    return { type: isInt ? "integer" : "number" };
  }
  if (inner instanceof z.ZodEnum) return { type: "string", enum: [...inner._def.values] };
  if (inner instanceof z.ZodArray) return { type: "array", items: zodToJsonSchema(inner._def.type) };
  if (inner instanceof z.ZodRecord) return { type: "object" };
  if (inner instanceof z.ZodUnion) {
    const options = (inner._def.options as z.ZodTypeAny[]).map(zodToJsonSchema);
    return { anyOf: options };
  }
  if (inner instanceof z.ZodObject) {
    const shape = inner.shape as Record<string, z.ZodTypeAny>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, field] of Object.entries(shape)) {
      const { optional } = unwrapZod(field);
      if (!optional) required.push(key);
      properties[key] = zodToJsonSchema(field);
    }
    return required.length > 0
      ? { type: "object", required, properties }
      : { type: "object", properties };
  }
  return { type: "object" };
}

const TOOL_SPECS: readonly (readonly [string, string, z.ZodTypeAny])[] = [
  [
    "propose_plan",
    "Architect proposes dynamic repository modules (disjoint write_scope) and initial tickets.",
    ProposePlanInputSchema,
  ],
  ["delegate", "Asynchronously delegate a task ticket to a teammate.", DelegateInputSchema],
  ["ask", "Synchronously ask a teammate; returns SUSPEND_NOW_WRITE_HANDOFF.", AskInputSchema],
  ["reply", "Reply to an existing thread and wake waiting teammates.", ReplyInputSchema],
  [
    "submit_work",
    "Audit changes physically via ScopeGuard, commit, and route to review/merge.",
    SubmitWorkInputSchema,
  ],
  ["request_review", "Asynchronously request code review for a commit.", RequestReviewInputSchema],
  ["submit_review", "Submit reviewer verdict (approve or request_changes).", SubmitReviewInputSchema],
  ["report_bug", "Report a bug with repro command through Bug Freshness Gate.", ReportBugInputSchema],
  [
    "propose_contract_change",
    "Propose a shared contract change for consensus.",
    ProposeContractChangeInputSchema,
  ],
  ["run_verification", "Run hidden full-tree Shadow Verification for your changes.", RunVerificationInputSchema],
  ["write_handoff", "Save handoff memory notes before exiting/suspending turn.", WriteHandoffInputSchema],
  [
    "signoff_qa",
    "QA or verification specialist signs off on the latest integrated revision (pass -> allow delivery; fail -> keep open/report bugs).",
    SignoffQaInputSchema,
  ],
  ["escalate_to_human", "Escalate a decision to the human developer.", EscalateToHumanInputSchema],
];

export const MCP_TOOL_DEFINITIONS: readonly McpToolDefinition[] = TOOL_SPECS.map(
  ([name, description, schema]) => ({ name, description, inputSchema: zodToJsonSchema(schema) }),
);

export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOL_DEFINITIONS.map((t) => t.name);
