import { describe, it, expect, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createAuthMiddleware, requireAdmin } from '../../src/middleware/authMiddleware.js';
import { ForbiddenError, UnauthorizedError } from '../../src/errors/AppError.js';

describe('Auth & Role Guard Middleware Unit Tests', () => {
  const jwtSecret = 'middleware-test-secret';
  const authenticate = createAuthMiddleware(jwtSecret);

  function mockRes(): Response {
    return {} as Response;
  }

  it('rejects requests missing Authorization Bearer token with UnauthorizedError', () => {
    const req = { headers: {} } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('rejects invalid or tampered JWT tokens with UnauthorizedError', () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('attaches authenticated user to req.user when JWT is valid', () => {
    const token = jwt.sign({ sub: 7, email: 'user@example.com', role: 'user' }, jwtSecret);
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual({
      id: 7,
      email: 'user@example.com',
      role: 'user'
    });
  });

  it('requireAdmin rejects standard users with ForbiddenError and allows admins', () => {
    const userReq = {
      user: { id: 1, email: 'user@example.com', role: 'user' as const }
    } as Request;
    const userNext = vi.fn() as unknown as NextFunction;
    requireAdmin(userReq, mockRes(), userNext);
    expect(userNext).toHaveBeenCalledWith(expect.any(ForbiddenError));

    const adminReq = {
      user: { id: 2, email: 'admin@example.com', role: 'admin' as const }
    } as Request;
    const adminNext = vi.fn() as unknown as NextFunction;
    requireAdmin(adminReq, mockRes(), adminNext);
    expect(adminNext).toHaveBeenCalledWith();
  });
});
