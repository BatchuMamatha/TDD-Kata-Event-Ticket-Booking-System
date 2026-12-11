import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError.js';
import type { EventRepository } from '../repositories/EventRepository.js';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  UpdateEventInput
} from '../types/event.js';
import { normalizeIsoDateTime, normalizeSearchDateBound } from '../utils/params.js';

/**
 * Encapsulates business rules for managing and searching events.
 */
export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  createEvent(input: CreateEventInput): EventRecord {
    this.assertUniqueEventCode(input.eventCode);

    return this.eventRepo.create({
      ...input,
      dateTime: normalizeIsoDateTime(input.dateTime)
    });
  }

  listUpcomingEvents(includePast = false): EventRecord[] {
    return this.eventRepo.findUpcoming(new Date().toISOString(), includePast);
  }

  searchEvents(rawFilters: EventSearchFilters): EventRecord[] {
    const normalized: EventSearchFilters = {
      name: rawFilters.name,
      venue: rawFilters.venue,
      category: rawFilters.category,
      includePast: rawFilters.includePast,
      minPrice: rawFilters.minPrice,
      maxPrice: rawFilters.maxPrice
    };

    if (rawFilters.startDate) {
      normalized.startDate = normalizeSearchDateBound(rawFilters.startDate, false);
    }

    if (rawFilters.endDate) {
      normalized.endDate = normalizeSearchDateBound(rawFilters.endDate, true);
    }

    if (
      normalized.startDate &&
      normalized.endDate &&
      normalized.startDate > normalized.endDate
    ) {
      throw new BadRequestError('startDate must be on or before endDate');
    }

    if (
      normalized.minPrice !== undefined &&
      normalized.maxPrice !== undefined &&
      normalized.minPrice > normalized.maxPrice
    ) {
      throw new BadRequestError('minPrice must be less than or equal to maxPrice');
    }

    return this.eventRepo.search(normalized, new Date().toISOString());
  }

  updateEvent(id: number, input: UpdateEventInput): EventRecord {
    const existing = this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }

    if (input.eventCode !== undefined) {
      this.assertUniqueEventCode(input.eventCode, id);
    }

    const normalizedInput: UpdateEventInput = {
      ...input,
      dateTime: input.dateTime !== undefined ? normalizeIsoDateTime(input.dateTime) : undefined
    };

    const updated = this.eventRepo.update(id, normalizedInput);
    if (!updated) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
    return updated;
  }

  deleteEvent(id: number): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
  }

  private assertUniqueEventCode(eventCode: string, excludeEventId?: number): void {
    const owner = this.eventRepo.findByEventCode(eventCode);
    if (owner && owner.id !== excludeEventId) {
      throw new ConflictError(`Event code "${eventCode.trim()}" already exists`);
    }
  }
}
