import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/BookingController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Creates Express router for /api/bookings protected endpoints.
 */
export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', asyncHandler(controller.myBookings));
  router.post('/:id/cancel', asyncHandler(controller.cancel));

  return router;
}
