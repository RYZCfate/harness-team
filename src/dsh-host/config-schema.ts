/** Optional DeepSeek Harness `@deepseek-ai/schemastery` volatile Config schema builder. */

interface SchemasteryLike {
  object(fields: Record<string, unknown>): Chainable;
  string(): Chainable;
  number(): Chainable;
  boolean(): Chainable;
  array(item: unknown): Chainable;
  dict(val: unknown): Chainable;
  union(items: unknown[]): Chainable;
  const(val: unknown): Chainable;
}

interface Chainable {
  default(v: unknown): Chainable;
  volatile(): Chainable;
  step(n: number): Chainable;
  min(n: number): Chainable;
  max(n: number): Chainable;
}

export async function buildDshVolatileConfigSchema(): Promise<unknown> {
  let z: SchemasteryLike | null = null;
  try {
    const pkgName = "@deepseek-ai/schemastery";
    const mod = (await import(pkgName)) as Record<string, unknown>;
    z = (mod.default ?? mod.Schema ?? mod) as SchemasteryLike;
  } catch {
    return undefined;
  }
  if (!z || typeof z.object !== "function") return undefined;

  return z.object({
    defaultSlotId: z.string().default("deepseek-harness-local").volatile(),
    isolationMode: z
      .union([z.const("write_guard"), z.const("strict_sparse")])
      .default("write_guard")
      .volatile(),
    hideTestsFromDevs: z.boolean().default(true).volatile(),
    architectCount: z.number().step(1).min(1).max(2).default(1).volatile(),
    architectSlotId: z.string().default("inherit").volatile(),
    devPerModule: z.number().step(1).min(1).max(3).default(1).volatile(),
    devSlotId: z.string().default("inherit").volatile(),
    maxConcurrentAgents: z.number().step(1).min(1).max(8).default(3).volatile(),
    qaCount: z.number().step(1).min(0).max(3).default(1).volatile(),
    qaSlotId: z.string().default("inherit").volatile(),
    bugfixMode: z
      .union([z.const("module_owner"), z.const("leased_specialist")])
      .default("module_owner")
      .volatile(),
    reviewerCount: z.number().step(1).min(0).max(3).default(1).volatile(),
    reviewerSlotId: z.string().default("inherit").volatile(),
    maxDebateRounds: z.number().step(1).min(1).max(10).default(3).volatile(),
    maxFixRetries: z.number().step(1).min(1).max(10).default(3).volatile(),
    budgetLimitUsd: z.number().min(1).max(500).default(10).volatile(),
    requirePlanApproval: z.boolean().default(true).volatile(),
    requireDeliveryApproval: z.boolean().default(true).volatile(),
    customRoles: z.array(z.object({})).default([]).volatile(),
    mcpRegistry: z.array(z.object({})).default([]).volatile(),
    roleLoadouts: z.dict(z.object({})).default({}).volatile(),
    customApiSlots: z.array(z.object({})).default([]).volatile(),
  });
}
