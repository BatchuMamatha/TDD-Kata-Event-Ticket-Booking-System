import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import type { BookingService } from '../services/BookingService.js';
import type { AddSeatsInput, BookTicketsInput } from '../types/booking.js';
import { parsePositiveIntId } from '../utils/params.js';

/**
 * HTTP controller for booking creation, seat restocking, user history, and cancellation.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const { tickets } = req.body as BookTicketsInput;
    const booking = this.bookingService.bookTickets(req.user.id, eventId, tickets);
    res.status(201).json(booking);
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const { seats } = req.body as AddSeatsInput;
    const updatedEvent = this.bookingService.addSeats(eventId, seats);
    res.status(200).json(updatedEvent);
  };

  myBookings = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const bookings = this.bookingService.getUserBookings(req.user.id);
    res.status(200).json(bookings);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const bookingId = parsePositiveIntId(req.params.id, 'booking ID');
    const cancelled = this.bookingService.cancelBooking(req.user.id, bookingId);
    res.status(200).json(cancelled);
  };
}
