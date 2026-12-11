import express, { type Application, type Request, type Response } from 'express';
import cors from 'cors';
import type { DatabaseSync } from 'node:sqlite';
import { NotFoundError } from './errors/AppError.js';
import { errorHandler } from './middleware/errorHandler.js';

/**
 * Creates and configures the Express application instance with injected
 * database dependencies so integration tests run against isolated DB files.
 */
export function createApp(db: DatabaseSync): Application {
  const app = express();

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

  app.use((req: Request, _res: Response, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorHandler);

  return app;
}
