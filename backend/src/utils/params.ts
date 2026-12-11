import { BadRequestError } from '../errors/AppError.js';

/**
 * Parses a route parameter as a strictly positive integer ID.
 */
export function parsePositiveIntId(rawValue: string | string[] | undefined, label = 'ID'): number {
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  const parsed = Number(value);
  if (!value || !Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestError(`Invalid ${label}: must be a positive whole number`);
  }
  return parsed;
}

/**
 * Validates and normalizes an ISO date/time string into UTC ISO format.
 */
export function normalizeIsoDateTime(value: string, fieldName = 'dateTime'): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`Invalid ${fieldName}: must be a valid ISO date/time`);
  }
  return parsed.toISOString();
}

/**
 * Normalizes search date bounds; date-only endDate values expand to end of day UTC.
 */
export function normalizeSearchDateBound(value: string, isEndBound: boolean): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isEndBound ? `${trimmed}T23:59:59.999Z` : `${trimmed}T00:00:00.000Z`;
  }
  return normalizeIsoDateTime(trimmed, isEndBound ? 'endDate' : 'startDate');
}

export function parseOptionalNonNegativeNumber(
  raw: unknown,
  fieldName: string
): number | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number`);
  }
  return value;
}

export function parseOptionalString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
