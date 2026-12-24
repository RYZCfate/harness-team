/** Lightweight loopback-only HTTP console serving the identical AI Team Settings & Live Room UI. */

import http from "node:http";

import { renderCodexLiveRoomHtml } from "./mcp-app-ui.js";

export const DEFAULT_CODEX_CONSOLE_PORT = 47892;

export interface ConsoleToolDispatcher {
  handleJsonRpc(msg: Record<string, unknown>): Promise<Record<string, unknown> | null>;
}

export class LocalConsoleServer {
  private readonly dispatcher: ConsoleToolDispatcher;
  private readonly preferredPort: number;
  private server: http.Server | null = null;
  private boundPort: number | null = null;

  constructor(dispatcher: ConsoleToolDispatcher, preferredPort = DEFAULT_CODEX_CONSOLE_PORT) {
    this.dispatcher = dispatcher;
    this.preferredPort = preferredPort;
  }

  get url(): string | null {
    return this.boundPort ? `http://127.0.0.1:${this.boundPort}` : null;
  }

  async start(): Promise<string> {
    if (this.server && this.boundPort) {
      return `http://127.0.0.1:${this.boundPort}`;
    }

    const createSrv = () =>
      http.createServer((req, res) => {
        void this.handleRequest(req, res);
      });

    const tryListen = (port: number): Promise<number> =>
      new Promise<number>((resolve, reject) => {
        const srv = createSrv();
        srv.once("error", reject);
        srv.listen(port, "127.0.0.1", () => {
          srv.off("error", reject);
          this.server = srv;
          const addr = srv.address();
          const actualPort = typeof addr === "object" && addr ? addr.port : port;
          this.boundPort = actualPort;
          resolve(actualPort);
        });
      });

    try {
      const p = await tryListen(this.preferredPort);
      return `http://127.0.0.1:${p}`;
    } catch {
      const p = await tryListen(0);
      return `http://127.0.0.1:${p}`;
    }
  }

  async stop(): Promise<void> {
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    if (!srv) return;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> {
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
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, url: this.url }));
      return;
    }

    if (req.method === "POST" && reqUrl.pathname === "/api/tool") {
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += buf.length;
        if (total > 1024 * 1024) {
          res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "Payload too large" }));
          return;
        }
        chunks.push(buf);
      }
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
          name?: string;
          arguments?: Record<string, unknown>;
        };
        const rpc = await this.dispatcher.handleJsonRpc({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: String(body.name ?? ""), arguments: body.arguments ?? {} },
        });
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(rpc?.result ?? { isError: true, structuredContent: { ok: false } }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(
          JSON.stringify({
            isError: true,
            structuredContent: { ok: false, error: err instanceof Error ? err.message : String(err) },
          }),
        );
      }
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}
