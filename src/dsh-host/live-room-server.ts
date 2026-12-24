/** In-process loopback SSE & action API backing DSH's native left-sidebar Live Collaboration Room. */

import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { discoverHostInventory, type LiveUpdateEvent, type TeamOrchestrator } from "../runtime/index.js";

export const DEFAULT_LIVE_ROOM_PORT = 18471;

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin || origin === "null") return true;
  return (
    origin.startsWith("http://127.0.0.1") ||
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://[::1]") ||
    origin.startsWith("file://") ||
    origin.startsWith("app://") ||
    origin.startsWith("dsh://") ||
    origin.startsWith("dsh-app://")
  );
}

function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin ?? "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function sendJson(req: IncomingMessage, res: ServerResponse, status: number, body: unknown): void {
  setCorsHeaders(req, res);
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        const parsed = raw ? (JSON.parse(raw) as unknown) : {};
        resolve(
          typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {},
        );
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export class LiveRoomServer {
  private readonly orchestrator: TeamOrchestrator;
  private readonly preferredPort: number;
  private server: http.Server | null = null;
  private boundPort: number | null = null;
  private readonly sseClients = new Set<ServerResponse>();
  private unsubscribe: (() => void) | null = null;

  constructor(orchestrator: TeamOrchestrator, preferredPort = DEFAULT_LIVE_ROOM_PORT) {
    this.orchestrator = orchestrator;
    this.preferredPort = preferredPort;
  }

  get baseUrl(): string {
    if (this.boundPort === null) {
      throw new Error("LiveRoomServer has not been started");
    }
    return `http://127.0.0.1:${this.boundPort}`;
  }

  async start(): Promise<string> {
    if (this.server && this.boundPort !== null) {
      return this.baseUrl;
    }

    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    const listenOn = (port: number): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => {
          server.off("error", reject);
          resolve();
        });
      });

    try {
      await listenOn(this.preferredPort);
    } catch {
      await listenOn(0);
    }

    const addr = server.address() as AddressInfo | null;
    if (!addr) {
      server.close();
      throw new Error("Failed to bind LiveRoomServer");
    }

    this.server = server;
    this.boundPort = addr.port;
    this.unsubscribe = this.orchestrator.subscribe((update) => this.broadcast(update));
    return this.baseUrl;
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
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }

  private broadcast(update: LiveUpdateEvent): void {
    const data = `event: ${update.type}\ndata: ${JSON.stringify(update)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(data);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!isAllowedOrigin(req.headers.origin)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (req.method === "OPTIONS") {
      setCorsHeaders(req, res);
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/api/health") {
        sendJson(req, res, 200, {
          ok: true,
          latestRunId: this.orchestrator.getLatestRunId(),
          runs: this.orchestrator.listRunIds(),
        });
        return;
      }

      if (req.method === "GET" && pathname === "/api/host-inventory") {
        const repoParam = url.searchParams.get("repo") ?? undefined;
        const latestId = this.orchestrator.getLatestRunId();
        const activeRepo = latestId
          ? this.orchestrator.getSession(latestId).repoRoot
          : repoParam;
        const profile = this.orchestrator.configStore.loadProfile(activeRepo);
        const inventory = discoverHostInventory({
          repoRoot: activeRepo,
          registeredMcps: profile.mcp_registry,
        });
        sendJson(req, res, 200, { ok: true, ...inventory });
        return;
      }

      if (req.method === "GET" && pathname === "/api/runs/latest") {
        const latest = this.orchestrator.getLatestRunId();
        if (!latest) {
          sendJson(req, res, 200, { active: false, snapshot: null });
          return;
        }
        sendJson(req, res, 200, { active: true, snapshot: this.orchestrator.getSnapshot(latest) });
        return;
      }

      if (req.method === "GET" && pathname === "/api/events") {
        setCorsHeaders(req, res);
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res.write(": connected\n\n");
        this.sseClients.add(res);
        req.on("close", () => {
          this.sseClients.delete(res);
        });
        return;
      }

      const interjectMatch = /^\/api\/runs\/([^/]+)\/interject$/.exec(pathname);
      if (req.method === "POST" && interjectMatch) {
        const body = await readJsonBody(req);
        const snap = await this.orchestrator.interjectHuman({
          runId: decodeURIComponent(interjectMatch[1]!),
          threadId: String(body.threadId ?? body.thread_id ?? ""),
          content: String(body.content ?? ""),
          autoDrain: Boolean(body.autoDrain),
        });
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      const decisionMatch = /^\/api\/runs\/([^/]+)\/decisions\/([^/]+)$/.exec(pathname);
      if (req.method === "POST" && decisionMatch) {
        const runId = decodeURIComponent(decisionMatch[1]!);
        const body = await readJsonBody(req);
        const runInBackground = body.background === true;
        const snap = await this.orchestrator.resolveDecision({
          runId,
          decisionId: decodeURIComponent(decisionMatch[2]!),
          chosenOption: String(body.option ?? body.chosenOption ?? ""),
          humanGuidance:
            typeof body.guidance === "string"
              ? body.guidance
              : typeof body.humanGuidance === "string"
                ? body.humanGuidance
                : null,
          autoDrain: runInBackground ? false : body.autoDrain !== false,
        });
        if (runInBackground) {
          const sess = this.orchestrator.getSession(runId);
          void this.orchestrator.drainWithQaGate(sess).catch(() => {});
        }
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      const deliverMatch = /^\/api\/runs\/([^/]+)\/deliver$/.exec(pathname);
      if (req.method === "POST" && deliverMatch) {
        const result = await this.orchestrator.deliverToMain(decodeURIComponent(deliverMatch[1]!));
        sendJson(req, res, 200, { ok: true, ...result });
        return;
      }

      const pauseMatch = /^\/api\/runs\/([^/]+)\/pause$/.exec(pathname);
      if (req.method === "POST" && pauseMatch) {
        const snap = await this.orchestrator.pauseRun(decodeURIComponent(pauseMatch[1]!));
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      const resumeMatch = /^\/api\/runs\/([^/]+)\/resume$/.exec(pathname);
      if (req.method === "POST" && resumeMatch) {
        const runId = decodeURIComponent(resumeMatch[1]!);
        const snap = await this.orchestrator.resumeRun(runId, false);
        const sess = this.orchestrator.getSession(runId);
        void this.orchestrator.drainWithQaGate(sess).catch(() => {});
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      const stopMatch = /^\/api\/runs\/([^/]+)\/stop$/.exec(pathname);
      if (req.method === "POST" && stopMatch) {
        const snap = await this.orchestrator.stopRun(decodeURIComponent(stopMatch[1]!));
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      const diffMatch = /^\/api\/runs\/([^/]+)\/revisions\/(\d+)\/diff$/.exec(pathname);
      if (req.method === "GET" && diffMatch) {
        const diff = await this.orchestrator.getRevisionDiff(
          decodeURIComponent(diffMatch[1]!),
          Number(diffMatch[2]!),
        );
        sendJson(req, res, 200, { ok: true, revId: Number(diffMatch[2]!), diff });
        return;
      }

      if (req.method === "POST" && pathname === "/api/runs/start") {
        const body = await readJsonBody(req);
        const goal = String(body.goal ?? "").trim();
        const repoRoot = String(body.repoRoot ?? body.repo_root ?? "").trim();
        if (!goal || !repoRoot) {
          sendJson(req, res, 400, { ok: false, error: "需要提供项目目录与任务目标" });
          return;
        }
        const snap = await this.orchestrator.startRun({
          goal,
          repoRoot,
          autoDrain: false,
          runInBackground: true,
          startHttpMcp: true,
        });
        sendJson(req, res, 200, { ok: true, snapshot: snap });
        return;
      }

      if (req.method === "POST" && pathname === "/api/runs/recover") {
        const body = await readJsonBody(req);
        const repoRoot = String(body.repoRoot ?? body.repo_root ?? "");
        const recovered = repoRoot ? await this.orchestrator.resumeExistingRun(repoRoot) : null;
        sendJson(req, res, 200, { ok: true, recovered: recovered !== null, ...recovered });
        return;
      }

      sendJson(req, res, 404, { ok: false, error: "Not found" });
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
}
