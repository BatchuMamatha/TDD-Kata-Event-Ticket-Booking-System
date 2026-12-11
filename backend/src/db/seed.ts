import 'dotenv/config';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { closeDatabase, createDatabase } from './database.js';
import { UserRepository } from '../repositories/UserRepository.js';
import { EventRepository } from '../repositories/EventRepository.js';
import { AuthService } from '../services/AuthService.js';

const daysFromNow = (days: number): string =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/**
 * Populates an idempotent baseline dataset (Admin, Demo User, and sample events)
 * for local development and manual QA verification.
 */
export async function seedDatabase(db: DatabaseSync, jwtSecret = 'seed-secret'): Promise<void> {
  const userRepo = new UserRepository(db);
  const authService = new AuthService(userRepo, jwtSecret);
  const eventRepo = new EventRepository(db);

  await authService.ensureAdmin({
    name: 'EventCraft Admin',
    email: 'admin@eventcraft.dev',
    password: 'Admin123!'
  });

  if (!userRepo.findByEmail('alex@eventcraft.dev')) {
    await authService.register({
      name: 'Alex Craft',
      email: 'alex@eventcraft.dev',
      password: 'User123!'
    });
  }

  const sampleEvents = [
    {
      eventCode: 'CONF-2027-01',
      name: 'Software Craftsmanship & AI Summit',
      venue: 'Bengaluru International Convention Centre',
      category: 'conference',
      dateTime: daysFromNow(14),
      ticketPrice: 129,
      seatsAvailable: 140
    },
    {
      eventCode: 'CONC-2027-02',
      name: 'Midnight Symphony & Electronic Fusion',
      venue: 'Mumbai Grand Arena',
      category: 'concert',
      dateTime: daysFromNow(7),
      ticketPrice: 75,
      seatsAvailable: 6
    },
    {
      eventCode: 'SPRT-2027-03',
      name: 'Champions T20 Night Clash',
      venue: 'Hyderabad Rajiv Gandhi Stadium',
      category: 'sports',
      dateTime: daysFromNow(21),
      ticketPrice: 95,
      seatsAvailable: 250
    },
    {
      eventCode: 'THTR-2027-04',
      name: 'The Glass Stage: Modern Drama',
      venue: 'Pune Royal Theatre',
      category: 'theatre',
      dateTime: daysFromNow(10),
      ticketPrice: 45,
      seatsAvailable: 0
    },
    {
      eventCode: 'CONC-2027-05',
      name: 'Blue Note Acoustic Sessions',
      venue: 'Delhi Habitat Amphitheatre',
      category: 'concert',
      dateTime: daysFromNow(30),
      ticketPrice: 55,
      seatsAvailable: 85
    }
  ];

  for (const event of sampleEvents) {
    if (!eventRepo.findByEventCode(event.eventCode)) {
      eventRepo.create(event);
    }
  }
}

const isExecutedDirectly =
  process.argv[1] && path.resolve(process.argv[1]).endsWith('seed.ts');

if (isExecutedDirectly) {
  const dbPath = path.resolve(process.env.DB_PATH ?? './data/events.db');
  const db = createDatabase(dbPath);
  seedDatabase(db, process.env.JWT_SECRET ?? 'dev-super-secret-change-in-production')
    .then(() => {
      console.log(`Seeded database at ${dbPath}`);
      closeDatabase(db);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      closeDatabase(db);
      process.exit(1);
    });
}
