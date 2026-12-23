/** Single-entry SQLite WAL database manager powered by Node 24 built-in `node:sqlite`. */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { StorageError } from "../domain/index.js";
import { SCHEMA_SQL } from "./schema.js";

export class Database {
  readonly dbPath: string;
  private conn: DatabaseSync | null = null;
  private inTransaction = false;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  connect(): void {
    if (this.conn !== null) {
      return;
    }
    if (this.dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    let conn: DatabaseSync | null = null;
    try {
      conn = new DatabaseSync(this.dbPath);
      conn.exec("PRAGMA journal_mode = WAL;");
      conn.exec("PRAGMA synchronous = NORMAL;");
      conn.exec("PRAGMA busy_timeout = 5000;");
      conn.exec("PRAGMA foreign_keys = ON;");
      conn.exec(SCHEMA_SQL);
      conn.exec("PRAGMA foreign_keys = ON;");
    } catch (err) {
      if (conn !== null) {
        try {
          conn.close();
        } catch {
          // Ignore close error on failed init.
        }
      }
      throw new StorageError(`Failed to initialize SQLite database: ${String(err)}`);
    }
    this.conn = conn;
  }

  close(): void {
    if (this.conn === null) {
      return;
    }
    const conn = this.conn;
    this.conn = null;
    this.inTransaction = false;
    conn.close();
  }

  requireConn(): DatabaseSync {
    if (this.conn === null) {
      throw new StorageError("Database is not connected");
    }
    return this.conn;
  }

  getPragma(pragmaName: string): string {
    const conn = this.requireConn();
    const row = conn.prepare(`PRAGMA ${pragmaName};`).get() as Record<string, unknown> | undefined;
    if (!row) {
      return "";
    }
    const firstValue = Object.values(row)[0];
    return firstValue === undefined || firstValue === null ? "" : String(firstValue);
  }

  /** Execute `fn` inside a `BEGIN IMMEDIATE` atomic transaction with guaranteed rollback on throw. */
  immediateTransaction<T>(fn: (conn: DatabaseSync) => T): T {
    const conn = this.requireConn();
    if (this.inTransaction) {
      throw new StorageError("Nested immediateTransaction calls are not permitted");
    }
    this.inTransaction = true;
    conn.exec("BEGIN IMMEDIATE;");
    try {
      const result = fn(conn);
      conn.exec("COMMIT;");
      return result;
    } catch (err) {
      try {
        conn.exec("ROLLBACK;");
      } catch {
        // Ignore secondary rollback error if SQLite already auto-rolled back.
      }
      throw err;
    } finally {
      this.inTransaction = false;
    }
  }
}
