import { describe, it, expect } from 'vitest';
import {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError
} from '../../src/errors/AppError.js';

describe('AppError Hierarchy', () => {
  it('constructs semantic HTTP errors with status codes and machine-readable codes', () => {
    const badRequest = new BadRequestError('Invalid ticket count');
    const unauthorized = new UnauthorizedError('Authentication required');
    const forbidden = new ForbiddenError('Admin access required');
    const notFound = new NotFoundError('Event not found');
    const conflict = new ConflictError('Event code already exists');

    expect(badRequest).toBeInstanceOf(AppError);
    expect(badRequest.statusCode).toBe(400);
    expect(badRequest.code).toBe('BAD_REQUEST');

    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.code).toBe('UNAUTHORIZED');

    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.code).toBe('FORBIDDEN');

    expect(notFound.statusCode).toBe(404);
    expect(notFound.code).toBe('NOT_FOUND');

    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe('CONFLICT');
  });
});
