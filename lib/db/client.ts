import { DatabaseSync, type StatementSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

export type DbConnection = DatabaseSync;

let dbInstance: DatabaseSync | null = null;
const stmtCache = new Map<string, StatementSync>();

export function getDbPath(): string {
  return process.env.MEDSURGE_DB_PATH || path.join(process.cwd(), "medsurge.db");
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dbPath = getDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  // Cache prepared statements by SQL text
  const origPrepare = db.prepare.bind(db);
  db.prepare = ((sql: string) => {
    let cached = stmtCache.get(sql);
    if (!cached) {
      cached = origPrepare(sql);
      stmtCache.set(sql, cached);
    }
    return cached;
  }) as typeof db.prepare;

  dbInstance = db;
  return db;
}

export function initSchema(db: DatabaseSync): void {
  const schemaPath = path.join(process.cwd(), "lib", "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");
  db.exec(sql);
}

export function runInTransaction<T>(db: DatabaseSync, fn: () => T, immediate = false): T {
  db.exec(immediate ? "BEGIN IMMEDIATE;" : "BEGIN;");
  try {
    const res = fn();
    db.exec("COMMIT;");
    return res;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // ignore rollback error if already rolled back
    }
    throw err;
  }
}

export function closeDb(): void {
  stmtCache.clear();
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
