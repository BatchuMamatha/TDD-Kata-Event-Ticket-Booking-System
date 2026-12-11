import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { createApp } from '../../src/app.js';

describe('API Health & Error Handling Integration', () => {
  let tempDir: string;
  let db: DatabaseSync;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-health-'));
    db = createDatabase(path.join(tempDir, 'test.db'));
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('GET /api/health returns 200 with connected database status', async () => {
    const app = createApp(db);
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      database: 'connected'
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns structured 404 JSON for unknown API routes', async () => {
    const app = createApp(db);
    const res = await request(app).get('/api/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/non-existent-route not found'
      }
    });
  });
});
