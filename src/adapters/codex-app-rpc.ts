/** Persistent JSON-RPC 2.0 stdio transport for `codex app-server` (domain-only imports). */

import { spawn, type ChildProcess } from "node:child_process";
import readline from "node:readline";

import { resolvePortableSpawn } from "../domain/index.js";

export type AppServerNotificationHandler = (method: string, params: Record<string, unknown>) => void;
export type AppServerRequestHandler = (
  method: string,
  params: Record<string, unknown>,
) => Promise<Record<string, unknown>> | Record<string, unknown>;

interface PendingCall {
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class CodexAppServerClient {
  private readonly command: string;
  private readonly envOverlay: Readonly<Record<string, string>>;
  private readonly onNotification: AppServerNotificationHandler;
  private readonly onServerRequest: AppServerRequestHandler;

  private child: ChildProcess | null = null;
  private initPromise: Promise<void> | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, PendingCall>();

  constructor(options: {
    command: string;
    envOverlay?: Readonly<Record<string, string>>;
    onNotification: AppServerNotificationHandler;
    onServerRequest: AppServerRequestHandler;
  }) {
    this.command = options.command;
    this.envOverlay = options.envOverlay ?? {};
    this.onNotification = options.onNotification;
    this.onServerRequest = options.onServerRequest;
  }

  get isRunning(): boolean {
    return this.child !== null && !this.child.killed && this.child.exitCode === null;
  }

  async ensureStarted(): Promise<void> {
    if (this.isRunning && this.initPromise) {
      return this.initPromise;
    }
    this.initPromise = this.spawnAndInitialize();
    try {
      await this.initPromise;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }

  private async spawnAndInitialize(): Promise<void> {
    const spec = resolvePortableSpawn(this.command, ["app-server"]);
    const child = spawn(spec.command, [...spec.args], {
      env: { ...process.env, ...spec.envOverlay, ...this.envOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.child = child;

    await new Promise<void>((resolve, reject) => {
      child.once("error", (err) => reject(err));
      child.once("spawn", () => resolve());
    });

    child.once("exit", (code) => {
      if (this.child === child) {
        this.child = null;
        this.initPromise = null;
      }
      for (const [id, p] of this.pending) {
        clearTimeout(p.timer);
        p.reject(new Error(`codex app-server exited (code=${String(code)})`));
        this.pending.delete(id);
      }
    });

    if (child.stdout) {
      const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      rl.on("line", (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(trimmed) as Record<string, unknown>;
        } catch {
          return;
        }
        this.handleIncoming(msg);
      });
    }

    await this.request(
      "initialize",
      {
        clientInfo: { name: "harness-team", title: "AI Team Orchestrator", version: "2.0.0" },
        capabilities: { experimentalApi: true },
      },
      15_000,
    );
    this.notify("initialized", {});
  }

  private handleIncoming(msg: Record<string, unknown>): void {
    const hasId = msg.id !== undefined && msg.id !== null;
    const method = typeof msg.method === "string" ? msg.method : null;

    if (hasId && !method) {
      const id = Number(msg.id);
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      clearTimeout(pending.timer);
      if (msg.error && typeof msg.error === "object") {
        const errObj = msg.error as Record<string, unknown>;
        pending.reject(new Error(String(errObj.message ?? "Codex app-server RPC error")));
      } else {
        pending.resolve(
          typeof msg.result === "object" && msg.result !== null
            ? (msg.result as Record<string, unknown>)
            : {},
        );
      }
      return;
    }

    const params =
      typeof msg.params === "object" && msg.params !== null
        ? (msg.params as Record<string, unknown>)
        : {};

    if (hasId && method) {
      Promise.resolve(this.onServerRequest(method, params))
        .then((result) => {
          this.writeLine({ jsonrpc: "2.0", id: msg.id, result });
        })
        .catch((err) => {
          this.writeLine({
            jsonrpc: "2.0",
            id: msg.id,
            error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
          });
        });
      return;
    }

    if (method) {
      this.onNotification(method, params);
    }
  }

  private writeLine(payload: Record<string, unknown>): void {
    if (!this.child?.stdin || this.child.stdin.destroyed) return;
    this.child.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  notify(method: string, params: Record<string, unknown>): void {
    this.writeLine({ jsonrpc: "2.0", method, params });
  }

  request(
    method: string,
    params: Record<string, unknown>,
    timeoutMs = 30_000,
  ): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Codex app-server RPC timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.writeLine({ jsonrpc: "2.0", id, method, params });
    });
  }

  async dispose(): Promise<void> {
    const child = this.child;
    this.child = null;
    this.initPromise = null;
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new Error("Codex app-server disposed"));
      this.pending.delete(id);
    }
    if (child && !child.killed) {
      child.kill();
    }
  }
}
