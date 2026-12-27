/** Shared loopback-only (127.0.0.1) HTTP server, Origin allowlist, CORS, and bounded JSON helpers. */

import http, { type IncomingMessage, type RequestListener, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export const DEFAULT_MAX_JSON_BODY_BYTES = 1_048_576;

export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Payload too large (max ${maxBytes} bytes)`);
    this.name = "PayloadTooLargeError";
  }
}

/** Allow local loopback browsers, Electron/WebView/null origins, or non-browser (empty) callers. */
export function isAllowedLoopbackOrigin(origin: string | undefined): boolean {
  if (!origin || origin === "null") return true;
  if (
    origin.startsWith("file://") ||
    origin.startsWith("app://") ||
    origin.startsWith("dsh://") ||
    origin.startsWith("dsh-app://")
  ) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    return (
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "localhost" ||
      parsed.hostname === "::1" ||
      parsed.hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

export function setLoopbackCorsHeaders(res: ServerResponse, origin: string | undefined): void {
  if (origin && isAllowedLoopbackOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

/** Read and parse a JSON object body with a hard byte cap (throws `PayloadTooLargeError` on overflow). */
export function readJsonBody(
  req: IncomingMessage,
  maxBytes = DEFAULT_MAX_JSON_BODY_BYTES,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let aborted = false;
    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      total += chunk.length;
      if (total > maxBytes) {
        aborted = true;
        reject(new PayloadTooLargeError(maxBytes));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw) as unknown;
        resolve(typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

/** Bind an HTTP server strictly to `127.0.0.1`, falling back to ephemeral port `0` when preferred port is busy. */
export async function bindLoopbackServer(
  handler: RequestListener,
  preferredPort: number,
): Promise<{ server: http.Server; port: number }> {
  const tryListen = (port: number): Promise<http.Server> =>
    new Promise((resolve, reject) => {
      const server = http.createServer(handler);
      server.once("error", reject);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", reject);
        resolve(server);
      });
    });

  let server: http.Server;
  try {
    server = await tryListen(preferredPort);
  } catch {
    server = await tryListen(0);
  }
  const addr = server.address() as AddressInfo | null;
  if (!addr) {
    server.close();
    throw new Error("Failed to bind loopback HTTP server port");
  }
  return { server, port: addr.port };
}

export function closeHttpServer(server: http.Server | null): Promise<void> {
  if (!server) return Promise.resolve();
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}
