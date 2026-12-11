import type { Request, Response } from 'express';
import type { EventService } from '../services/EventService.js';
import type {
  CreateEventInput,
  EventSearchFilters,
  UpdateEventInput
} from '../types/event.js';
import {
  parseOptionalNonNegativeNumber,
  parseOptionalString,
  parsePositiveIntId
} from '../utils/params.js';

/**
 * HTTP controller for event catalog CRUD and search endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const created = this.eventService.createEvent(req.body as CreateEventInput);
    res.status(201).json(created);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const includePast = req.query.includePast === 'true';
    const events = this.eventService.listUpcomingEvents(includePast);
    res.status(200).json(events);
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const filters: EventSearchFilters = {
      name: parseOptionalString(req.query.name),
      venue: parseOptionalString(req.query.venue),
      category: parseOptionalString(req.query.category),
      startDate: parseOptionalString(req.query.startDate),
      endDate: parseOptionalString(req.query.endDate),
      minPrice: parseOptionalNonNegativeNumber(req.query.minPrice, 'minPrice'),
      maxPrice: parseOptionalNonNegativeNumber(req.query.maxPrice, 'maxPrice'),
      includePast: req.query.includePast === 'true'
    };

    const results = this.eventService.searchEvents(filters);
    res.status(200).json(results);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const updated = this.eventService.updateEvent(id, req.body as UpdateEventInput);
    res.status(200).json(updated);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    this.eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully', id });
  };
}
