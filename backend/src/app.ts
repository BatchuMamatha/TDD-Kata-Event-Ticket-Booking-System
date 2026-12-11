import express, { type Application, type Request, type Response } from 'express';
import cors from 'cors';
import type { DatabaseSync } from 'node:sqlite';
import { NotFoundError } from './errors/AppError.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UserRepository } from './repositories/UserRepository.js';
import { EventRepository } from './repositories/EventRepository.js';
import { BookingRepository } from './repositories/BookingRepository.js';
import { AuthService } from './services/AuthService.js';
import { EventService } from './services/EventService.js';
import { BookingService } from './services/BookingService.js';
import { AuthController } from './controllers/AuthController.js';
import { EventController } from './controllers/EventController.js';
import { BookingController } from './controllers/BookingController.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';

export interface AppOptions {
  jwtSecret?: string;
  jwtExpiresIn?: string;
}

/**
 * Creates and configures the Express application instance with injected
 * database dependencies so integration tests run against isolated DB files.
 */
export function createApp(db: DatabaseSync, options: AppOptions = {}): Application {
  const app = express();
  const jwtSecret =
    options.jwtSecret ?? process.env.JWT_SECRET ?? 'dev-super-secret-change-in-production';
  const jwtExpiresIn = options.jwtExpiresIn ?? process.env.JWT_EXPIRES_IN ?? '24h';

  const authenticate = createAuthMiddleware(jwtSecret);

  const userRepo = new UserRepository(db);
  const authService = new AuthService(userRepo, jwtSecret, jwtExpiresIn);
  const authController = new AuthController(authService);

  const eventRepo = new EventRepository(db);
  const eventService = new EventService(eventRepo);
  const eventController = new EventController(eventService);

  const bookingRepo = new BookingRepository(db);
  const bookingService = new BookingService(db, eventRepo, bookingRepo);
  const bookingController = new BookingController(bookingService);

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
      credentials: true
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    db.prepare('SELECT 1 AS ok').get();
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, authenticate));
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  app.use((req: Request, _res: Response, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorHandler);

  return app;
}
