/** Lightweight loopback-only HTTP console serving the identical AI Team Settings & Live Room UI. */

import type http from "node:http";

import {
  PayloadTooLargeError,
  bindLoopbackServer,
  closeHttpServer,
  isAllowedLoopbackOrigin,
  readJsonBody,
  sendJson,
  type LiveUpdateEvent,
} from "../runtime/index.js";
import { renderCodexLiveRoomHtml } from "./mcp-app-ui.js";

export const DEFAULT_CODEX_CONSOLE_PORT = 47892;

export interface ConsoleToolDispatcher {
  handleJsonRpc(msg: Record<string, unknown>): Promise<Record<string, unknown> | null>;
  subscribeLive?(listener: (update: LiveUpdateEvent) => void): () => void;
}

export class LocalConsoleServer {
  private readonly dispatcher: ConsoleToolDispatcher;
  private readonly preferredPort: number;
  private server: http.Server | null = null;
  private boundPort: number | null = null;
  private readonly sseClients = new Set<http.ServerResponse>();
  private unsubscribe: (() => void) | null = null;

  constructor(dispatcher: ConsoleToolDispatcher, preferredPort = DEFAULT_CODEX_CONSOLE_PORT) {
    this.dispatcher = dispatcher;
    this.preferredPort = preferredPort;
  }

  get url(): string | null {
    return this.boundPort ? `http://127.0.0.1:${this.boundPort}` : null;
  }

  async start(): Promise<string> {
    if (this.server && this.boundPort) return `http://127.0.0.1:${this.boundPort}`;
    const bound = await bindLoopbackServer((req, res) => {
      void this.handleRequest(req, res);
    }, this.preferredPort);
    this.server = bound.server;
    this.boundPort = bound.port;
    if (typeof this.dispatcher.subscribeLive === "function") {
      this.unsubscribe = this.dispatcher.subscribeLive((ev) => this.broadcast(ev));
    }
    return `http://127.0.0.1:${bound.port}`;
  }

  async stop(): Promise<void> {
    this.unsubscribe?.();
    this.unsubscribe = null;
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
        // Ignore closed socket.
      }
    }
    this.sseClients.clear();
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    await closeHttpServer(srv);
  }

  private broadcast(update: LiveUpdateEvent): void {
    if (this.sseClients.size === 0) return;
    const frame = `event: ${update.type}\ndata: ${JSON.stringify(update)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> {
    if (!isAllowedLoopbackOrigin(req.headers.origin)) {
      sendJson(res, 403, { ok: false, error: "Forbidden origin" });
      return;
    }

    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");

    if (req.method === "GET" && (reqUrl.pathname === "/" || reqUrl.pathname === "/index.html")) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(renderCodexLiveRoomHtml());
      return;
    }

    if (req.method === "GET" && reqUrl.pathname === "/api/health") {
      sendJson(res, 200, { ok: true, url: this.url, sse: true });
      return;
    }

    if (req.method === "GET" && reqUrl.pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      res.write(": connected\n\n");
      this.sseClients.add(res);
      req.on("close", () => this.sseClients.delete(res));
      return;
    }

    if (req.method === "POST" && reqUrl.pathname === "/api/tool") {
      try {
        const body = await readJsonBody(req);
        const rpc = await this.dispatcher.handleJsonRpc({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: String(body.name ?? ""),
            arguments:
              typeof body.arguments === "object" && body.arguments !== null
                ? (body.arguments as Record<string, unknown>)
                : {},
          },
        });
        sendJson(res, 200, rpc?.result ?? { isError: true, structuredContent: { ok: false } });
      } catch (err) {
        if (err instanceof PayloadTooLargeError) {
          sendJson(res, 413, { ok: false, error: "Payload too large" });
          return;
        }
        sendJson(res, 400, {
          isError: true,
          structuredContent: {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          },
        });
      }
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}
