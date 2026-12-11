import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from '../errors/AppError.js';
import type { BookingRepository } from '../repositories/BookingRepository.js';
import type { EventRepository } from '../repositories/EventRepository.js';
import type { BookingRecord, BookingWithEventRecord } from '../types/booking.js';
import type { EventRecord } from '../types/event.js';

/**
 * Encapsulates atomic ticket booking, seat restocking, and cancellation rules.
 */
export class BookingService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly eventRepo: EventRepository,
    private readonly bookingRepo: BookingRepository
  ) {}

  bookTickets(userId: number, eventId: number, tickets: number): BookingRecord {
    this.assertPositiveWholeNumber(tickets, 'tickets');

    return withTransaction(this.db, () => {
      const event = this.requireEvent(eventId);
      this.assertEventNotStarted(event.dateTime, 'Cannot book tickets for a past or started event');

      const deducted = this.eventRepo.deductSeatsIfAvailable(eventId, tickets);
      if (!deducted) {
        throw new ConflictError(
          `Not enough seats available for "${event.name}" (requested ${tickets}, available ${event.seatsAvailable})`
        );
      }

      const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
      return this.bookingRepo.create({
        userId,
        eventId,
        tickets,
        unitPrice: event.ticketPrice,
        totalPrice
      });
    });
  }

  addSeats(eventId: number, seats: number): EventRecord {
    this.assertPositiveWholeNumber(seats, 'seats');

    const updated = this.eventRepo.addSeats(eventId, seats);
    if (!updated) {
      throw new NotFoundError(`Event with ID ${eventId} not found`);
    }
    return updated;
  }

  getUserBookings(userId: number): BookingWithEventRecord[] {
    return this.bookingRepo.findByUserIdWithEvent(userId);
  }

  cancelBooking(userId: number, bookingId: number): BookingRecord {
    return withTransaction(this.db, () => {
      const booking = this.bookingRepo.findById(bookingId);
      if (!booking) {
        throw new NotFoundError(`Booking with ID ${bookingId} not found`);
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking has already been cancelled');
      }

      const event = this.requireEvent(booking.eventId);
      this.assertEventNotStarted(
        event.dateTime,
        'Cannot cancel a booking after the event has started'
      );

      const cancelled = this.bookingRepo.markCancelledIfConfirmed(bookingId);
      if (!cancelled) {
        throw new ConflictError('Booking has already been cancelled');
      }

      this.eventRepo.addSeats(booking.eventId, booking.tickets);
      return this.bookingRepo.findById(bookingId)!;
    });
  }

  private assertPositiveWholeNumber(value: number, fieldName: string): void {
    if (!Number.isInteger(value) || value < 1) {
      throw new BadRequestError(`${fieldName} must be a whole number of at least 1`);
    }
  }

  private requireEvent(eventId: number): EventRecord {
    const event = this.eventRepo.findById(eventId);
    if (!event) {
      throw new NotFoundError(`Event with ID ${eventId} not found`);
    }
    return event;
  }

  private assertEventNotStarted(dateTime: string, message: string): void {
    if (new Date(dateTime).getTime() <= Date.now()) {
      throw new BadRequestError(message);
    }
  }
}
