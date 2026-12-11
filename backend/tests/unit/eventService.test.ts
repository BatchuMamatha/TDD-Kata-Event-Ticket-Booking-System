import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { EventRepository } from '../../src/repositories/EventRepository.js';
import { EventService } from '../../src/services/EventService.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../src/errors/AppError.js';

describe('EventService Unit Tests', () => {
  let tempDir: string;
  let db: DatabaseSync;
  let eventRepo: EventRepository;
  let eventService: EventService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-service-unit-'));
    db = createDatabase(path.join(tempDir, 'test.db'));
    eventRepo = new EventRepository(db);
    eventService = new EventService(eventRepo);
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const futureDate = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  it('creates an event and rejects duplicate event codes (case-insensitive)', () => {
    const created = eventService.createEvent({
      eventCode: 'CONF-2027',
      name: 'Global Craft Summit',
      venue: 'Bengaluru Palace',
      category: 'conference',
      dateTime: futureDate(10),
      ticketPrice: 99.5,
      seatsAvailable: 250
    });

    expect(created).toMatchObject({
      eventCode: 'CONF-2027',
      name: 'Global Craft Summit',
      venue: 'Bengaluru Palace',
      category: 'conference',
      ticketPrice: 99.5,
      seatsAvailable: 250
    });

    expect(() =>
      eventService.createEvent({
        eventCode: 'conf-2027',
        name: 'Duplicate Summit',
        venue: 'Other Venue',
        category: 'conference',
        dateTime: futureDate(12),
        ticketPrice: 50,
        seatsAvailable: 100
      })
    ).toThrow(ConflictError);
  });

  it('lists only upcoming events sorted chronologically by dateTime', () => {
    eventService.createEvent({
      eventCode: 'PAST-1',
      name: 'Past Concert',
      venue: 'Old Arena',
      category: 'concert',
      dateTime: pastDate(5),
      ticketPrice: 40,
      seatsAvailable: 20
    });

    eventService.createEvent({
      eventCode: 'UP-LATER',
      name: 'Later Show',
      venue: 'Arena B',
      category: 'theatre',
      dateTime: futureDate(20),
      ticketPrice: 60,
      seatsAvailable: 80
    });

    eventService.createEvent({
      eventCode: 'UP-SOON',
      name: 'Soon Show',
      venue: 'Arena A',
      category: 'concert',
      dateTime: futureDate(5),
      ticketPrice: 30,
      seatsAvailable: 100
    });

    const upcoming = eventService.listUpcomingEvents();
    expect(upcoming.map((e) => e.eventCode)).toEqual(['UP-SOON', 'UP-LATER']);
  });

  it('searches upcoming events by name, venue, category, date range, and price range', () => {
    eventService.createEvent({
      eventCode: 'ROCK-1',
      name: 'Midnight Rock Live',
      venue: 'Mumbai Dome',
      category: 'concert',
      dateTime: '2027-06-10T18:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 150
    });

    eventService.createEvent({
      eventCode: 'TECH-1',
      name: 'TypeScript Conf',
      venue: 'Pune Convention Center',
      category: 'conference',
      dateTime: '2027-07-15T09:00:00.000Z',
      ticketPrice: 120,
      seatsAvailable: 300
    });

    eventService.createEvent({
      eventCode: 'ROCK-2',
      name: 'Acoustic Rock Night',
      venue: 'Mumbai Studio',
      category: 'concert',
      dateTime: '2027-08-20T20:00:00.000Z',
      ticketPrice: 45,
      seatsAvailable: 60
    });

    expect(eventService.searchEvents({ name: 'rock', venue: 'mumbai' })).toHaveLength(2);
    expect(eventService.searchEvents({ category: 'CONFERENCE' }).map((e) => e.eventCode)).toEqual([
      'TECH-1'
    ]);
    expect(
      eventService.searchEvents({ minPrice: 50, maxPrice: 100 }).map((e) => e.eventCode)
    ).toEqual(['ROCK-1']);
    expect(
      eventService
        .searchEvents({ startDate: '2027-07-01', endDate: '2027-08-20' })
        .map((e) => e.eventCode)
    ).toEqual(['TECH-1', 'ROCK-2']);
  });

  it('rejects invalid search price or date ranges with BadRequestError', () => {
    expect(() => eventService.searchEvents({ minPrice: 100, maxPrice: 20 })).toThrow(
      BadRequestError
    );
    expect(() =>
      eventService.searchEvents({ startDate: '2027-09-10', endDate: '2027-09-01' })
    ).toThrow(BadRequestError);
  });

  it('updates event details, allows keeping own eventCode, and rejects colliding eventCode', () => {
    const first = eventService.createEvent({
      eventCode: 'EVT-1',
      name: 'Event One',
      venue: 'Venue 1',
      category: 'sports',
      dateTime: futureDate(10),
      ticketPrice: 25,
      seatsAvailable: 50
    });

    const second = eventService.createEvent({
      eventCode: 'EVT-2',
      name: 'Event Two',
      venue: 'Venue 2',
      category: 'sports',
      dateTime: futureDate(15),
      ticketPrice: 35,
      seatsAvailable: 70
    });

    const updated = eventService.updateEvent(first.id, {
      eventCode: 'EVT-1',
      name: 'Event One Updated',
      ticketPrice: 30
    });
    expect(updated.name).toBe('Event One Updated');
    expect(updated.ticketPrice).toBe(30);

    expect(() =>
      eventService.updateEvent(second.id, { eventCode: 'EVT-1' })
    ).toThrow(ConflictError);

    expect(() => eventService.updateEvent(9999, { name: 'Missing' })).toThrow(NotFoundError);
  });

  it('deletes an existing event and throws NotFoundError for missing event', () => {
    const created = eventService.createEvent({
      eventCode: 'DEL-1',
      name: 'Temporary Event',
      venue: 'Hall C',
      category: 'theatre',
      dateTime: futureDate(8),
      ticketPrice: 20,
      seatsAvailable: 40
    });

    eventService.deleteEvent(created.id);
    expect(eventService.listUpcomingEvents()).toHaveLength(0);
    expect(() => eventService.deleteEvent(created.id)).toThrow(NotFoundError);
  });
});
