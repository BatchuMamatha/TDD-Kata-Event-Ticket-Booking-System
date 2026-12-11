import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { EventRepository } from '../../src/repositories/EventRepository.js';
import { BookingRepository } from '../../src/repositories/BookingRepository.js';
import { EventService } from '../../src/services/EventService.js';
import { BookingService } from '../../src/services/BookingService.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from '../../src/errors/AppError.js';

describe('BookingService Unit Tests', () => {
  let tempDir: string;
  let db: DatabaseSync;
  let userRepo: UserRepository;
  let eventRepo: EventRepository;
  let bookingRepo: BookingRepository;
  let eventService: EventService;
  let bookingService: BookingService;
  let user1Id: number;
  let user2Id: number;

  const futureDate = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'booking-unit-'));
    db = createDatabase(path.join(tempDir, 'test.db'));
    userRepo = new UserRepository(db);
    eventRepo = new EventRepository(db);
    bookingRepo = new BookingRepository(db);
    eventService = new EventService(eventRepo);
    bookingService = new BookingService(db, eventRepo, bookingRepo);

    user1Id = userRepo.create({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hash',
      role: 'user'
    }).id;

    user2Id = userRepo.create({
      name: 'Bob',
      email: 'bob@example.com',
      passwordHash: 'hash',
      role: 'user'
    }).id;
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('books tickets, deducts seats atomically, and preserves price snapshot on later event price changes', () => {
    const event = eventService.createEvent({
      eventCode: 'BOOK-1',
      name: 'Craft Conf',
      venue: 'Main Auditorium',
      category: 'conference',
      dateTime: futureDate(10),
      ticketPrice: 49.5,
      seatsAvailable: 10
    });

    const booking = bookingService.bookTickets(user1Id, event.id, 3);
    expect(booking).toMatchObject({
      userId: user1Id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 49.5,
      totalPrice: 148.5,
      status: 'confirmed'
    });

    expect(eventRepo.findById(event.id)!.seatsAvailable).toBe(7);

    // Admin updates ticket price later; existing booking total must remain unchanged
    eventService.updateEvent(event.id, { ticketPrice: 99 });
    const myBookings = bookingService.getUserBookings(user1Id);
    expect(myBookings[0].unitPrice).toBe(49.5);
    expect(myBookings[0].totalPrice).toBe(148.5);
  });

  it('rejects invalid ticket counts (0, negative, fractional) and exceeding seats without modifying seatsAvailable', () => {
    const event = eventService.createEvent({
      eventCode: 'BOOK-VAL',
      name: 'Jazz Night',
      venue: 'Club',
      category: 'concert',
      dateTime: futureDate(5),
      ticketPrice: 30,
      seatsAvailable: 4
    });

    for (const invalidCount of [0, -2, 1.5, NaN]) {
      expect(() => bookingService.bookTickets(user1Id, event.id, invalidCount)).toThrow(
        BadRequestError
      );
    }

    expect(() => bookingService.bookTickets(user1Id, event.id, 5)).toThrow(ConflictError);
    expect(eventRepo.findById(event.id)!.seatsAvailable).toBe(4);
  });

  it('rejects booking for past events and missing events', () => {
    const pastEvent = eventService.createEvent({
      eventCode: 'PAST-EVT',
      name: 'Old Show',
      venue: 'Hall',
      category: 'theatre',
      dateTime: pastDate(2),
      ticketPrice: 25,
      seatsAvailable: 50
    });

    expect(() => bookingService.bookTickets(user1Id, pastEvent.id, 1)).toThrow(BadRequestError);
    expect(() => bookingService.bookTickets(user1Id, 9999, 1)).toThrow(NotFoundError);
  });

  it('adds seats atomically and rejects non-positive or fractional seat counts', () => {
    const event = eventService.createEvent({
      eventCode: 'SEAT-ADD',
      name: 'Tech Expo',
      venue: 'Hall A',
      category: 'conference',
      dateTime: futureDate(8),
      ticketPrice: 50,
      seatsAvailable: 10
    });

    const updated = bookingService.addSeats(event.id, 50);
    expect(updated.seatsAvailable).toBe(60);

    expect(() => bookingService.addSeats(event.id, 0)).toThrow(BadRequestError);
    expect(() => bookingService.addSeats(event.id, 2.5)).toThrow(BadRequestError);
    expect(() => bookingService.addSeats(9999, 10)).toThrow(NotFoundError);
  });

  it('allows owner to cancel before event starts, restores seats, and blocks non-owner, double-cancel, or started events', () => {
    const event = eventService.createEvent({
      eventCode: 'CANCEL-1',
      name: 'Symphony Live',
      venue: 'Opera House',
      category: 'concert',
      dateTime: futureDate(12),
      ticketPrice: 80,
      seatsAvailable: 20
    });

    const booking = bookingService.bookTickets(user1Id, event.id, 4);
    expect(eventRepo.findById(event.id)!.seatsAvailable).toBe(16);

    // Non-owner cannot cancel
    expect(() => bookingService.cancelBooking(user2Id, booking.id)).toThrow(ForbiddenError);

    // Owner cancels successfully
    const cancelled = bookingService.cancelBooking(user1Id, booking.id);
    expect(cancelled.status).toBe('cancelled');
    expect(eventRepo.findById(event.id)!.seatsAvailable).toBe(20);

    // Cannot cancel twice
    expect(() => bookingService.cancelBooking(user1Id, booking.id)).toThrow(ConflictError);

    // Move event start time into the past and verify a fresh booking cannot be cancelled after start
    const booking2 = bookingService.bookTickets(user1Id, event.id, 2);
    eventService.updateEvent(event.id, { dateTime: pastDate(1) });
    expect(() => bookingService.cancelBooking(user1Id, booking2.id)).toThrow(BadRequestError);
  });
});
