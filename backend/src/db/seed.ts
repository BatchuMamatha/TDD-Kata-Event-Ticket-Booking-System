import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { closeDatabase, createDatabase } from './database.js';
import { UserRepository } from '../repositories/UserRepository.js';
import { EventRepository } from '../repositories/EventRepository.js';
import { AuthService } from '../services/AuthService.js';

const daysFromNow = (days: number): string =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export interface SeedOptions {
  jwtSecret?: string;
  adminEmail?: string;
  adminPassword?: string;
  userEmail?: string;
  userPassword?: string;
}

export interface SeedResult {
  adminEmail: string;
  adminPassword: string;
  userEmail: string;
  userPassword: string;
}

function resolveSeedPassword(envValue: string | undefined): string {
  const trimmed = envValue?.trim();
  return trimmed && trimmed.length >= 6 ? trimmed : crypto.randomBytes(9).toString('base64url');
}

/**
 * Populates an idempotent baseline dataset (Admin, Demo User, and sample events)
 * using environment variables or freshly generated local passwords.
 */
export async function seedDatabase(
  db: DatabaseSync,
  options: SeedOptions = {}
): Promise<SeedResult> {
  const jwtSecret = options.jwtSecret ?? 'seed-secret';
  const adminEmail = options.adminEmail ?? process.env.SEED_ADMIN_EMAIL ?? 'admin@eventcraft.dev';
  const adminPassword = resolveSeedPassword(options.adminPassword ?? process.env.SEED_ADMIN_PASSWORD);
  const userEmail = options.userEmail ?? process.env.SEED_USER_EMAIL ?? 'alex@eventcraft.dev';
  const userPassword = resolveSeedPassword(options.userPassword ?? process.env.SEED_USER_PASSWORD);

  const userRepo = new UserRepository(db);
  const authService = new AuthService(userRepo, jwtSecret);
  const eventRepo = new EventRepository(db);

  await authService.ensureAdmin({
    name: 'EventCraft Admin',
    email: adminEmail,
    password: adminPassword
  });

  if (!userRepo.findByEmail(userEmail)) {
    await authService.register({
      name: 'Alex Craft',
      email: userEmail,
      password: userPassword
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

  return { adminEmail, adminPassword, userEmail, userPassword };
}

const isExecutedDirectly =
  process.argv[1] && path.resolve(process.argv[1]).endsWith('seed.ts');

if (isExecutedDirectly) {
  const dbPath = path.resolve(process.env.DB_PATH ?? './data/events.db');
  const db = createDatabase(dbPath);
  seedDatabase(db, {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-super-secret-change-in-production'
  })
    .then((result) => {
      console.log(`Seeded database at ${dbPath}`);
      console.log(`Admin account: ${result.adminEmail} (password: ${result.adminPassword})`);
      console.log(`Demo user:     ${result.userEmail} (password: ${result.userPassword})`);
      closeDatabase(db);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      closeDatabase(db);
      process.exit(1);
    });
}
