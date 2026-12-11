import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { EventController } from '../controllers/EventController.js';
import type { BookingController } from '../controllers/BookingController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  dateTime: z.string().trim().min(1, 'Date and time are required'),
  ticketPrice: z.number({ invalid_type_error: 'Ticket price must be a number' }).min(0),
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats available must be an integer' })
    .int('Seats available must be a whole number')
    .min(0)
});

const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update'
  });

const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'tickets must be a whole number' })
    .int('tickets must be a whole number of at least 1')
    .min(1, 'tickets must be at least 1')
});

const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'seats must be a whole number' })
    .int('seats must be a whole number of at least 1')
    .min(1, 'seats must be at least 1')
});

/**
 * Creates Express router for /api/events protected endpoints.
 */
export function createEventRouter(
  controller: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', asyncHandler(controller.list));
  router.get('/search', asyncHandler(controller.search));
  router.post('/', requireAdmin, validateBody(createEventSchema), asyncHandler(controller.create));
  router.put('/:id', requireAdmin, validateBody(updateEventSchema), asyncHandler(controller.update));
  router.delete('/:id', requireAdmin, asyncHandler(controller.remove));
  router.post('/:id/book', validateBody(bookTicketsSchema), asyncHandler(bookingController.book));
  router.post(
    '/:id/add-seats',
    requireAdmin,
    validateBody(addSeatsSchema),
    asyncHandler(bookingController.addSeats)
  );

  return router;
}
