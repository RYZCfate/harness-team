/** Local-only (127.0.0.1) MCP Streamable HTTP JSON-RPC 2.0 server with Bearer turn_token auth. */

import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { ZodError } from "zod";

import { AiTeamError, UnauthorizedTokenError } from "../domain/index.js";
import { MCP_TOOL_DEFINITIONS } from "./schemas.js";
import type { McpCollaborationServer } from "./server.js";

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export class McpHttpBridge {
  private readonly mcpServer: McpCollaborationServer;
  private readonly requestedPort: number;
  private server: http.Server | null = null;
  private boundPort: number | null = null;

  constructor(mcpServer: McpCollaborationServer, port = 0) {
    this.mcpServer = mcpServer;
    this.requestedPort = port;
  }

  get endpointUrl(): string {
    if (this.boundPort === null) {
      throw new Error("McpHttpBridge has not been started");
    }
    return `http://127.0.0.1:${this.boundPort}/mcp`;
  }

  async start(): Promise<string> {
    if (this.server && this.boundPort !== null) {
      return this.endpointUrl;
    }

    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.requestedPort, "127.0.0.1", () => {
        server.off("error", reject);
        resolve();
      });
    });

    const addr = server.address() as AddressInfo | null;
    if (!addr) {
      server.close();
      throw new Error("Failed to bind McpHttpBridge port");
    }
    this.server = server;
    this.boundPort = addr.port;
    return this.endpointUrl;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname !== "/mcp") {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    if (req.method === "GET") {
      res.writeHead(405);
      res.end();
      return;
    }
    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }

    const authHdr = req.headers.authorization ?? "";
    let token = authHdr.startsWith("Bearer ") ? authHdr.slice("Bearer ".length).trim() : "";
    if (!token) {
      token = url.searchParams.get("token")?.trim() ?? "";
    }

    try {
      this.mcpServer.tokens.resolve(token);
    } catch (err) {
      if (err instanceof UnauthorizedTokenError) {
        sendJson(res, 401, { error: err.message });
        return;
      }
      throw err;
    }

    let payload: Record<string, unknown>;
    try {
      const raw = await readRequestBody(req);
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        sendJson(res, 400, {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Invalid JSON payload" },
        });
        return;
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      sendJson(res, 400, {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Invalid JSON payload" },
      });
      return;
    }

    const method = String(payload.method ?? "");
    const reqId = payload.id ?? null;
    const params =
      typeof payload.params === "object" && payload.params !== null
        ? (payload.params as Record<string, unknown>)
        : {};

    if (reqId === null && method.startsWith("notifications/")) {
      res.writeHead(202);
      res.end();
      return;
    }

    if (method === "initialize") {
      const proto = String(params.protocolVersion ?? "2025-03-26");
      sendJson(res, 200, {
        jsonrpc: "2.0",
        id: reqId,
        result: {
          protocolVersion: proto,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "ai-team-collaboration", version: "2.0.0" },
        },
      });
      return;
    }

    if (method === "ping") {
      sendJson(res, 200, { jsonrpc: "2.0", id: reqId, result: {} });
      return;
    }

    if (method === "tools/list") {
      sendJson(res, 200, {
        jsonrpc: "2.0",
        id: reqId,
        result: { tools: MCP_TOOL_DEFINITIONS },
      });
      return;
    }

    if (method === "tools/call") {
      const toolName = String(params.name ?? "");
      const args =
        typeof params.arguments === "object" && params.arguments !== null
          ? (params.arguments as Record<string, unknown>)
          : {};
      try {
        const resp = await this.mcpServer.callTool(token, toolName, args);
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id: reqId,
          result: {
            content: [{ type: "text", text: JSON.stringify(resp) }],
            isError: !resp.ok,
          },
        });
      } catch (err) {
        if (err instanceof ZodError || err instanceof AiTeamError) {
          sendJson(res, 200, {
            jsonrpc: "2.0",
            id: reqId,
            result: {
              content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }],
              isError: true,
            },
          });
          return;
        }
        sendJson(res, 500, {
          jsonrpc: "2.0",
          id: reqId,
          error: { code: -32603, message: String(err) },
        });
      }
      return;
    }

    sendJson(res, 200, {
      jsonrpc: "2.0",
      id: reqId,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}
