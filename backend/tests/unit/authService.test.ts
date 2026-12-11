import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError.js';

describe('AuthService Unit Tests', () => {
  let tempDir: string;
  let db: DatabaseSync;
  let userRepo: UserRepository;
  let authService: AuthService;
  const jwtSecret = 'test-secret-key';

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-auth-unit-'));
    db = createDatabase(path.join(tempDir, 'test.db'));
    userRepo = new UserRepository(db);
    authService = new AuthService(userRepo, jwtSecret);
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('registers a new user with hashed password, lowercase email, user role, and signed JWT', async () => {
    const result = await authService.register({
      name: 'Alice Craft',
      email: 'ALICE@Example.com',
      password: 'password123'
    });

    expect(result.user).toMatchObject({
      name: 'Alice Craft',
      email: 'alice@example.com',
      role: 'user'
    });
    expect('passwordHash' in result.user).toBe(false);

    const decoded = jwt.verify(result.token, jwtSecret) as { sub: string; email: string; role: string };
    expect(Number(decoded.sub)).toBe(result.user.id);
    expect(decoded.email).toBe('alice@example.com');
    expect(decoded.role).toBe('user');

    const stored = userRepo.findByEmail('alice@example.com');
    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe('password123');
  });

  it('rejects duplicate email registration regardless of casing with ConflictError', async () => {
    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123'
    });

    await expect(
      authService.register({
        name: 'Alice Clone',
        email: 'Alice@Example.COM',
        password: 'password456'
      })
    ).rejects.toThrow(ConflictError);
  });

  it('logs in a valid user and rejects invalid password or unknown email with UnauthorizedError', async () => {
    await authService.register({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'secret-password'
    });

    const loginResult = await authService.login({
      email: 'BOB@example.com',
      password: 'secret-password'
    });
    expect(loginResult.user.email).toBe('bob@example.com');
    expect(typeof loginResult.token).toBe('string');

    await expect(
      authService.login({ email: 'bob@example.com', password: 'wrong-password' })
    ).rejects.toThrow(UnauthorizedError);

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'secret-password' })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('creates an admin account idempotently via ensureAdmin', async () => {
    const first = await authService.ensureAdmin({
      name: 'System Admin',
      email: 'admin@example.com',
      password: 'admin-password-123'
    });
    const second = await authService.ensureAdmin({
      name: 'System Admin',
      email: 'admin@example.com',
      password: 'admin-password-123'
    });

    expect(first.role).toBe('admin');
    expect(second.id).toBe(first.id);
  });
});
