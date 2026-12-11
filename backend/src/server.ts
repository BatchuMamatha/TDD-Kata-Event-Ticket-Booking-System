import 'dotenv/config';
import path from 'node:path';
import { createDatabase, closeDatabase } from './db/database.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 5000);
const DB_PATH = path.resolve(process.env.DB_PATH ?? './data/events.db');

const db = createDatabase(DB_PATH);
const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
});

function shutdown(): void {
  server.close(() => {
    closeDatabase(db);
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
