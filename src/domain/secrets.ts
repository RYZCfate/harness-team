/** Zero-plaintext SecretRef validator and log redactor. */

import { z } from "zod";

const SECRET_REF_RE = /^(env:[A-Z][A-Z0-9_]{1,127}|keyring:[a-z0-9_.-]{1,64}\/[a-z0-9_.-]{1,128})$/;

const PLAINTEXT_SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{12,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bgh[pousr]_[A-Za-z0-9]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
];

export function validateSecretRef(value: string): string {
  const trimmed = value;
  if (trimmed !== value.trim() || !trimmed) {
    throw new Error("SecretRef must be a non-empty trimmed `env:VAR` or `keyring:svc/key` value.");
  }
  for (const pat of PLAINTEXT_SECRET_PATTERNS) {
    pat.lastIndex = 0;
    if (pat.test(trimmed)) {
      throw new Error("Plaintext secret forbidden; use `env:VAR_NAME` or `keyring:service/key`.");
    }
  }
  if (!SECRET_REF_RE.test(trimmed)) {
    throw new Error(
      `Invalid SecretRef ${JSON.stringify(value)}; expected \`env:VAR_NAME\` or \`keyring:service/key\`.`,
    );
  }
  return trimmed;
}

export const SecretRefSchema = z
  .string()
  .superRefine((val, ctx) => {
    try {
      validateSecretRef(val);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

export type SecretRef = z.infer<typeof SecretRefSchema>;

export function redactText(text: string): string {
  let out = text;
  for (const pat of PLAINTEXT_SECRET_PATTERNS) {
    out = out.replace(pat, "[REDACTED_SECRET]");
  }
  return out;
}

/** Resolve a single `env:VAR_NAME` reference from `sourceEnv`, returning `null` if unset or unsupported. */
export function resolveSecretEnvRef(
  ref: string | null | undefined,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): string | null {
  if (!ref || !ref.startsWith("env:")) return null;
  const val = sourceEnv[ref.slice("env:".length)];
  return val && val.trim() ? val : null;
}

/** Resolve `env:VAR_NAME` references from host environment into a subprocess/header overlay. */
export function resolveSecretEnvRefs(
  envRefs: Readonly<Record<string, string>>,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [targetVar, ref] of Object.entries(envRefs)) {
    if (ref.startsWith("env:")) {
      const val = sourceEnv[ref.slice("env:".length)];
      if (val) resolved[targetVar] = val;
    }
  }
  return resolved;
}

/** True when a URL targets local loopback (`127.0.0.1`, `localhost`, `::1`). */
export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}
