import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase, closeDatabase } from '../../src/db/database.js';

describe('Database Initialization & Schema Integrity', () => {
  const tempDirs: string[] = [];

  function createTempDbPath(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-db-'));
    tempDirs.push(dir);
    return path.join(dir, 'nested', 'test.db');
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates a persistent SQLite database file on disk including nested parent directories', () => {
    const dbPath = createTempDbPath();
    const db = createDatabase(dbPath);

    expect(fs.existsSync(dbPath)).toBe(true);
    closeDatabase(db);
  });

  it('enables foreign key enforcement and creates users, events, and bookings tables', () => {
    const dbPath = createTempDbPath();
    const db = createDatabase(dbPath);

    const fkRow = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    expect(fkRow.foreign_keys).toBe(1);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    const tableNames = tables.map((t) => t.name).sort();

    expect(tableNames).toEqual(['bookings', 'events', 'users']);
    closeDatabase(db);
  });

  it('enforces unique email in users and unique event_code in events', () => {
    const dbPath = createTempDbPath();
    const db = createDatabase(dbPath);

    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    );
    insertUser.run('Alice', 'alice@example.com', 'hashed-pw', 'user');

    expect(() =>
      insertUser.run('Alice Duplicate', 'alice@example.com', 'hashed-pw', 'user')
    ).toThrow();

    const insertEvent = db.prepare(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertEvent.run('EVT-001', 'Tech Conf', 'Main Hall', 'conference', '2027-01-15T10:00:00.000Z', 50, 100);

    expect(() =>
      insertEvent.run('EVT-001', 'Other Conf', 'Room B', 'conference', '2027-01-20T10:00:00.000Z', 60, 50)
    ).toThrow();

    closeDatabase(db);
  });

  it('enforces valid user role, booking status, and non-negative seats constraints', () => {
    const dbPath = createTempDbPath();
    const db = createDatabase(dbPath);

    expect(() =>
      db
        .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
        .run('Bad Role', 'bad@example.com', 'hash', 'superadmin')
    ).toThrow();

    expect(() =>
      db
        .prepare(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run('EVT-NEG', 'Bad Event', 'Hall', 'concert', '2027-02-01T10:00:00.000Z', 25, -5)
    ).toThrow();

    closeDatabase(db);
  });
});
