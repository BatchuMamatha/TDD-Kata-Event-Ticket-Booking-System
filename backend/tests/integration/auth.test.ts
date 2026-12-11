import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { createApp } from '../../src/app.js';

describe('Auth API Integration Tests (/api/auth)', () => {
  let tempDir: string;
  let db: DatabaseSync;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-auth-int-'));
    db = createDatabase(path.join(tempDir, 'test.db'));
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('POST /api/auth/register creates a standard user and returns 201 with JWT', async () => {
    const app = createApp(db, { jwtSecret: 'integration-secret' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!'
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'user'
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/register prevents client-supplied role escalation to admin', async () => {
    const app = createApp(db, { jwtSecret: 'integration-secret' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'admin'
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('POST /api/auth/register rejects invalid inputs (400) and duplicate emails (409)', async () => {
    const app = createApp(db, { jwtSecret: 'integration-secret' });

    const invalidRes = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: '123'
    });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('BAD_REQUEST');

    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'Password123!'
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUP@example.com',
      password: 'Password123!'
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('POST /api/auth/login authenticates valid user (200) and rejects invalid credentials (401)', async () => {
    const app = createApp(db, { jwtSecret: 'integration-secret' });

    await request(app).post('/api/auth/register').send({
      name: 'Login Tester',
      email: 'login@example.com',
      password: 'Password123!'
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'Password123!'
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
    expect(okRes.body.user.email).toBe('login@example.com');

    const badPwRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword!'
    });
    expect(badPwRes.status).toBe(401);
    expect(badPwRes.body.error.code).toBe('UNAUTHORIZED');
  });
});
