import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';
import type { AuthUser, UserRole } from '../types/auth.js';

interface DecodedTokenPayload {
  sub?: number | string;
  email?: string;
  role?: UserRole;
}

/**
 * Returns the authenticated user from req.user or throws UnauthorizedError.
 */
export function requireAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.user;
}

/**
 * Creates Express middleware that verifies Bearer JWT tokens and populates req.user.
 */
export function createAuthMiddleware(jwtSecret: string): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or invalid Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    try {
      const payload = jwt.verify(token, jwtSecret) as DecodedTokenPayload;
      const userId = Number(payload.sub);

      if (!Number.isInteger(userId) || !payload.email || (payload.role !== 'user' && payload.role !== 'admin')) {
        next(new UnauthorizedError('Invalid authentication token payload'));
        return;
      }

      req.user = {
        id: userId,
        email: payload.email,
        role: payload.role
      };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired authentication token'));
    }
  };
}

/**
 * Restricts route access to authenticated users with the 'admin' role.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'admin') {
    next(new ForbiddenError('Admin access required'));
    return;
  }

  next();
}
