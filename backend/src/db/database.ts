import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_SQL } from './schema.js';

/**
 * Opens (or creates) a file-backed SQLite database, enforces foreign keys,
 * configures WAL mode for concurrency, and applies schema migrations.
 */
export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const parentDir = path.dirname(dbPath);
    fs.mkdirSync(parentDir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);
  return db;
}

/**
 * Safely closes an open SQLite database connection.
 */
export function closeDatabase(db: DatabaseSync): void {
  db.close();
}

/**
 * Runs a callback inside an immediate SQLite write transaction, rolling back
 * automatically on any error so multi-step updates stay atomic.
 */
export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if transaction was already closed
    }
    throw err;
  }
}
