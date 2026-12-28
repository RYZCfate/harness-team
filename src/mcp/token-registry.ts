/** Short-lived one-time turn_token identity binding registry for MCP Server. */

import { randomBytes } from "node:crypto";

import { UnauthorizedTokenError, type AgentRole } from "../domain/index.js";

export interface TurnIdentity {
  readonly runId: string;
  readonly agentId: string;
  readonly role: AgentRole;
  readonly expiresAtMs: number;
}

export class TurnTokenRegistry {
  private readonly defaultTtlMs: number;
  private readonly clockMs: () => number;
  private readonly tokens = new Map<string, TurnIdentity>();

  constructor(options?: { defaultTtlSeconds?: number; clockMs?: () => number }) {
    this.defaultTtlMs = (options?.defaultTtlSeconds ?? 600) * 1000;
    this.clockMs = options?.clockMs ?? (() => Date.now());
  }

  /** Mint a cryptographic random token bound strictly to `(runId, agentId, role)`. */
  issue(input: {
    runId: string;
    agentId: string;
    role: AgentRole;
    ttlSeconds?: number;
  }): string {
    const ttlMs = input.ttlSeconds !== undefined ? input.ttlSeconds * 1000 : this.defaultTtlMs;
    const token = randomBytes(32).toString("base64url");
    this.tokens.set(token, {
      runId: input.runId,
      agentId: input.agentId,
      role: input.role,
      expiresAtMs: this.clockMs() + ttlMs,
    });
    return token;
  }

  /** Resolve a bearer/turn token to its bound TurnIdentity or throw UnauthorizedTokenError. */
  resolve(token: string | null | undefined): TurnIdentity {
    if (!token) {
      throw new UnauthorizedTokenError("Missing MCP turn_token");
    }
    const cleaned = token.startsWith("Bearer ") ? token.slice("Bearer ".length).trim() : token.trim();
    const identity = this.tokens.get(cleaned);
    if (!identity) {
      throw new UnauthorizedTokenError("Unknown or revoked MCP turn_token");
    }
    if (this.clockMs() >= identity.expiresAtMs) {
      this.tokens.delete(cleaned);
      throw new UnauthorizedTokenError("Expired MCP turn_token");
    }
    return identity;
  }

  revoke(token: string): void {
    const cleaned = token.startsWith("Bearer ") ? token.slice("Bearer ".length).trim() : token.trim();
    this.tokens.delete(cleaned);
  }

  /**
   * Issue a stable session-scoped token for `(runId, agentId, role)` or reuse & refresh an existing
   * valid one so MCP `Authorization` headers stay byte-identical across turns (maximizing KV Cache).
   */
  issueOrReuseForAgent(input: {
    runId: string;
    agentId: string;
    role: AgentRole;
    ttlSeconds?: number;
  }): string {
    const ttlMs = input.ttlSeconds !== undefined ? input.ttlSeconds * 1000 : this.defaultTtlMs;
    const now = this.clockMs();
    for (const [tok, ident] of this.tokens.entries()) {
      if (
        ident.runId === input.runId &&
        ident.agentId === input.agentId &&
        ident.role === input.role &&
        now < ident.expiresAtMs
      ) {
        this.tokens.set(tok, { ...ident, expiresAtMs: now + ttlMs });
        return tok;
      }
    }
    return this.issue(input);
  }

  revokeAllForRun(runId: string): number {
    let removed = 0;
    for (const [tok, ident] of this.tokens.entries()) {
      if (ident.runId === runId) {
        this.tokens.delete(tok);
        removed += 1;
      }
    }
    return removed;
  }

  revokeAllForAgent(agentId: string): number {
    let removed = 0;
    for (const [tok, ident] of this.tokens.entries()) {
      if (ident.agentId === agentId) {
        this.tokens.delete(tok);
        removed += 1;
      }
    }
    return removed;
  }
}
