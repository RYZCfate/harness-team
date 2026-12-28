/** In-process loopback SSE & action API backing DSH's native left-sidebar Live Collaboration Room. */

import type http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";

import {
  PayloadTooLargeError,
  bindLoopbackServer,
  closeHttpServer,
  discoverHostInventory,
  isAllowedLoopbackOrigin,
  readJsonBody,
  sendJson as sendRawJson,
  setLoopbackCorsHeaders,
  type LiveUpdateEvent,
  type TeamOrchestrator,
} from "../runtime/index.js";

export const DEFAULT_LIVE_ROOM_PORT = 18471;

function sendCorsJson(req: IncomingMessage, res: ServerResponse, status: number, body: unknown): void {
  setLoopbackCorsHeaders(res, req.headers.origin);
  sendRawJson(res, status, body);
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
    if (this.boundPort === null) throw new Error("LiveRoomServer has not been started");
    return `http://127.0.0.1:${this.boundPort}`;
  }

  async start(): Promise<string> {
    if (this.server && this.boundPort !== null) return this.baseUrl;
    const bound = await bindLoopbackServer((req, res) => {
      void this.handleRequest(req, res);
    }, this.preferredPort);
    this.server = bound.server;
    this.boundPort = bound.port;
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
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    await closeHttpServer(srv);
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
    if (!isAllowedLoopbackOrigin(req.headers.origin)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (req.method === "OPTIONS") {
      setLoopbackCorsHeaders(res, req.headers.origin);
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;

    try {
      if (req.method === "GET") {
        if (pathname === "/api/health") {
          sendCorsJson(req, res, 200, {
            ok: true,
            latestRunId: this.orchestrator.getLatestRunId(),
            runs: this.orchestrator.listRunIds(),
          });
          return;
        }
        if (pathname === "/api/host-inventory") {
          const latestId = this.orchestrator.getLatestRunId();
          const activeRepo = latestId
            ? this.orchestrator.getSession(latestId).repoRoot
            : (url.searchParams.get("repo") ?? undefined);
          const profile = this.orchestrator.configStore.loadProfile(activeRepo);
          const inventory = discoverHostInventory({
            repoRoot: activeRepo,
            registeredMcps: profile.mcp_registry,
          });
          sendCorsJson(req, res, 200, { ok: true, ...inventory });
          return;
        }
        if (pathname === "/api/runs/latest") {
          const latest = this.orchestrator.getLatestRunId();
          sendCorsJson(
            req,
            res,
            200,
            latest ? { active: true, snapshot: this.orchestrator.getSnapshot(latest) } : { active: false, snapshot: null },
          );
          return;
        }
        if (pathname === "/api/events") {
          setLoopbackCorsHeaders(res, req.headers.origin);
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
        const deliveryDiffMatch = /^\/api\/runs\/([^/]+)\/delivery-diff$/.exec(pathname);
        if (deliveryDiffMatch) {
          const sum = await this.orchestrator.getDeliverySummaryDiff(
            decodeURIComponent(deliveryDiffMatch[1]!),
          );
          sendCorsJson(req, res, 200, { ok: true, ...sum });
          return;
        }
        const diffMatch = /^\/api\/runs\/([^/]+)\/revisions\/(\d+)\/diff$/.exec(pathname);
        if (diffMatch) {
          const revId = Number(diffMatch[2]!);
          const diff = await this.orchestrator.getRevisionDiff(decodeURIComponent(diffMatch[1]!), revId);
          sendCorsJson(req, res, 200, { ok: true, revId, diff });
          return;
        }
      }

      if (req.method === "POST") {
        if (pathname === "/api/runs/start") {
          const body = await readJsonBody(req);
          const goal = String(body.goal ?? "").trim();
          const repoRoot = String(body.repoRoot ?? body.repo_root ?? "").trim();
          if (!goal || !repoRoot) {
            sendCorsJson(req, res, 400, { ok: false, error: "需要提供项目目录与任务目标" });
            return;
          }
          const snap = await this.orchestrator.startRun({
            goal,
            repoRoot,
            autoDrain: false,
            runInBackground: true,
            startHttpMcp: true,
          });
          sendCorsJson(req, res, 200, { ok: true, snapshot: snap });
          return;
        }
        if (pathname === "/api/runs/recover") {
          const body = await readJsonBody(req);
          const repoRoot = String(body.repoRoot ?? body.repo_root ?? "");
          const recovered = repoRoot ? await this.orchestrator.resumeExistingRun(repoRoot) : null;
          sendCorsJson(req, res, 200, { ok: true, recovered: recovered !== null, ...recovered });
          return;
        }
        const runAction = /^\/api\/runs\/([^/]+)\/(interject|deliver|rework|pause|resume|stop)$/.exec(pathname);
        if (runAction) {
          const runId = decodeURIComponent(runAction[1]!);
          const action = runAction[2]!;
          if (action === "rework") {
            const body = await readJsonBody(req);
            const reworkRes = await this.orchestrator.requestDeliveryRework({
              runId,
              feedback: String(body.feedback ?? ""),
              moduleId: typeof body.moduleId === "string" ? body.moduleId : null,
              targetAgentId: typeof body.targetAgentId === "string" ? body.targetAgentId : null,
              autoDrain: false,
            });
            const session = this.orchestrator.getSession(runId);
            if (!session.closed) {
              void this.orchestrator.drainWithQaGate(session).catch(() => {});
            }
            sendCorsJson(req, res, 200, { ok: true, ...reworkRes });
            return;
          }
          if (action === "interject") {
            const body = await readJsonBody(req);
            const rawTid = String(body.threadId ?? body.thread_id ?? "").trim();
            const rawTarget = String(body.targetAgentId ?? body.target_agent ?? "").trim();
            const snapshot = await this.orchestrator.interjectHuman({
              runId,
              threadId: rawTid || null,
              targetAgentId: rawTarget || null,
              content: String(body.content ?? ""),
              autoDrain: Boolean(body.autoDrain),
            });
            sendCorsJson(req, res, 200, { ok: true, snapshot });
            return;
          }
          if (action === "deliver") {
            sendCorsJson(req, res, 200, { ok: true, ...(await this.orchestrator.deliverToMain(runId)) });
            return;
          }
          if (action === "pause") {
            sendCorsJson(req, res, 200, { ok: true, snapshot: await this.orchestrator.pauseRun(runId) });
            return;
          }
          if (action === "resume") {
            const snapshot = await this.orchestrator.resumeRun(runId, false);
            void this.orchestrator.drainWithQaGate(this.orchestrator.getSession(runId)).catch(() => {});
            sendCorsJson(req, res, 200, { ok: true, snapshot });
            return;
          }
          sendCorsJson(req, res, 200, { ok: true, snapshot: await this.orchestrator.stopRun(runId) });
          return;
        }
        const agentActionMatch = /^\/api\/runs\/([^/]+)\/agents\/([^/]+)\/(pause|resume|interrupt|wake|loadout)$/.exec(
          pathname,
        );
        if (agentActionMatch) {
          const runId = decodeURIComponent(agentActionMatch[1]!);
          const agentId = decodeURIComponent(agentActionMatch[2]!);
          const act = agentActionMatch[3]!;
          if (act === "loadout") {
            const body = await readJsonBody(req);
            const loadout =
              typeof body.loadout === "object" && body.loadout !== null
                ? (body.loadout as Record<string, unknown>)
                : body;
            const snapshot = this.orchestrator.updateAgentLoadout(agentId, loadout, runId);
            sendCorsJson(req, res, 200, { ok: true, agentId, snapshot });
            return;
          }
          if (act === "pause") {
            sendCorsJson(req, res, 200, {
              ok: true,
              agentId,
              snapshot: await this.orchestrator.pauseAgent(agentId, runId),
            });
            return;
          }
          if (act === "interrupt") {
            sendCorsJson(req, res, 200, {
              ok: true,
              agentId,
              snapshot: await this.orchestrator.interruptAgent(agentId, runId),
            });
            return;
          }
          const snapshot = await this.orchestrator.resumeAgent(agentId, runId, false);
          const session = this.orchestrator.getSession(runId);
          if (snapshot.run.status === "running" && !session.closed) {
            void this.orchestrator.drainWithQaGate(session).catch(() => {});
          }
          sendCorsJson(req, res, 200, { ok: true, agentId, snapshot });
          return;
        }
        const decisionMatch = /^\/api\/runs\/([^/]+)\/decisions\/([^/]+)$/.exec(pathname);
        if (decisionMatch) {
          const runId = decodeURIComponent(decisionMatch[1]!);
          const body = await readJsonBody(req);
          const runInBackground = body.background === true;
          const snapshot = await this.orchestrator.resolveDecision({
            runId,
            decisionId: decodeURIComponent(decisionMatch[2]!),
            chosenOption: String(body.option ?? body.chosenOption ?? ""),
            humanGuidance:
              typeof body.guidance === "string"
                ? body.guidance
                : typeof body.humanGuidance === "string"
                  ? body.humanGuidance
                  : null,
            moduleOverrides:
              typeof body.moduleOverrides === "object" && body.moduleOverrides !== null
                ? (body.moduleOverrides as Record<string, number>)
                : undefined,
            verificationCommand:
              typeof body.verificationCommand === "string" ? body.verificationCommand : null,
            autoDrain: runInBackground ? false : body.autoDrain !== false,
          });
          if (runInBackground) {
            void this.orchestrator.drainWithQaGate(this.orchestrator.getSession(runId)).catch(() => {});
          }
          sendCorsJson(req, res, 200, { ok: true, snapshot });
          return;
        }
      }

      sendCorsJson(req, res, 404, { ok: false, error: "Not found" });
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        sendCorsJson(req, res, 413, { ok: false, error: err.message });
        return;
      }
      sendCorsJson(req, res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
}
