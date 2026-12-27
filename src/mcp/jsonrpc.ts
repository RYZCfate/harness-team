/** Shared MCP JSON-RPC 2.0 protocol dispatcher (HTTP Streamable & stdio). */

import type { McpToolDefinition } from "./schemas.js";

export interface JsonRpcResponse {
  readonly jsonrpc: "2.0";
  readonly id: unknown;
  readonly result?: unknown;
  readonly error?: { readonly code: number; readonly message: string };
}

export interface McpJsonRpcDispatchConfig {
  readonly serverName: string;
  readonly serverVersion?: string;
  readonly capabilities?: Readonly<Record<string, unknown>>;
  readonly tools: readonly McpToolDefinition[];
  readonly onToolCall: (
    name: string,
    args: Record<string, unknown>,
    params: Record<string, unknown>,
  ) => Promise<unknown>;
  readonly onCustomMethod?: (
    method: string,
    params: Record<string, unknown>,
    id: unknown,
  ) => Promise<JsonRpcResponse | null | undefined>;
}

export function jsonRpcResult(id: unknown, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

export function jsonRpcError(id: unknown, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/**
 * Dispatch a single MCP JSON-RPC 2.0 request.
 * Returns `null` for notifications (no response should be emitted).
 */
export async function dispatchMcpJsonRpc(
  payload: Readonly<Record<string, unknown>>,
  config: McpJsonRpcDispatchConfig,
): Promise<JsonRpcResponse | null> {
  const method = String(payload.method ?? "");
  const id = payload.id ?? null;
  const params =
    typeof payload.params === "object" && payload.params !== null && !Array.isArray(payload.params)
      ? (payload.params as Record<string, unknown>)
      : {};

  if (id === null && method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    const protocolVersion = String(params.protocolVersion ?? "2025-03-26");
    return jsonRpcResult(id, {
      protocolVersion,
      capabilities: config.capabilities ?? { tools: { listChanged: false } },
      serverInfo: { name: config.serverName, version: config.serverVersion ?? "2.0.0" },
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: config.tools });
  }

  if (method === "tools/call") {
    const toolName = String(params.name ?? "");
    const args =
      typeof params.arguments === "object" &&
      params.arguments !== null &&
      !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};
    const result = await config.onToolCall(toolName, args, params);
    return jsonRpcResult(id, result);
  }

  if (config.onCustomMethod) {
    const custom = await config.onCustomMethod(method, params, id);
    if (custom !== undefined) return custom;
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
