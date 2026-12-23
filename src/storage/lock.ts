/** Cross-platform single-instance exclusive file lock for `.ai_team/runtime.lock`. */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { InstanceLockError } from "../domain/index.js";

interface LockPayload {
  pid: number;
  token: string;
  acquiredAt: string;
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // EPERM means the process exists but belongs to another user.
    return code === "EPERM";
  }
}

export class RuntimeLock {
  readonly lockPath: string;
  private fd: number | null = null;
  private token: string | null = null;

  constructor(lockPath: string) {
    this.lockPath = lockPath;
  }

  get isLocked(): boolean {
    return this.fd !== null;
  }

  acquire(): void {
    if (this.fd !== null) {
      return;
    }
    fs.mkdirSync(path.dirname(this.lockPath), { recursive: true });
    const token = randomUUID();
    const payload: LockPayload = {
      pid: process.pid,
      token,
      acquiredAt: new Date().toISOString(),
    };

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const fd = fs.openSync(this.lockPath, "wx", 0o600);
        try {
          fs.writeFileSync(fd, JSON.stringify(payload), { encoding: "utf8" });
          fs.fsyncSync(fd);
        } catch (writeErr) {
          fs.closeSync(fd);
          this.safeUnlink();
          throw writeErr;
        }
        this.fd = fd;
        this.token = token;
        return;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "EEXIST") {
          throw new InstanceLockError(
            `Failed to acquire runtime lock ${this.lockPath}: ${String(err)}`,
          );
        }
        if (attempt === 0 && this.tryReclaimStaleLock()) {
          continue;
        }
        throw new InstanceLockError(`Runtime lock already held: ${this.lockPath}`);
      }
    }
    throw new InstanceLockError(`Runtime lock already held: ${this.lockPath}`);
  }

  release(): void {
    if (this.fd === null) {
      return;
    }
    const fd = this.fd;
    const expectedToken = this.token;
    this.fd = null;
    this.token = null;
    try {
      fs.closeSync(fd);
    } finally {
      if (expectedToken === null || this.readLockPayload()?.token === expectedToken) {
        this.safeUnlink();
      }
    }
  }

  private readLockPayload(): LockPayload | null {
    try {
      const raw = fs.readFileSync(this.lockPath, "utf8");
      const parsed = JSON.parse(raw) as Partial<LockPayload>;
      if (typeof parsed.pid === "number" && typeof parsed.token === "string") {
        return {
          pid: parsed.pid,
          token: parsed.token,
          acquiredAt: typeof parsed.acquiredAt === "string" ? parsed.acquiredAt : "",
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private tryReclaimStaleLock(): boolean {
    const existing = this.readLockPayload();
    if (!existing) {
      return false;
    }
    if (isProcessAlive(existing.pid)) {
      return false;
    }
    this.safeUnlink();
    return true;
  }

  private safeUnlink(): void {
    try {
      fs.unlinkSync(this.lockPath);
    } catch {
      // Ignore ENOENT or race during cleanup.
    }
  }
}
