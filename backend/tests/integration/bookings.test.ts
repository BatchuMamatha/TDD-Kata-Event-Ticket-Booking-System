import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, closeDatabase } from '../../src/db/database.js';
import { createApp } from '../../src/app.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';

describe('Bookings & Seats API Integration Tests', () => {
  let tempDir: string;
  let db: DatabaseSync;
  let adminToken: string;
  let user1Token: string;
  let user2Token: string;
  const jwtSecret = 'bookings-integration-secret';

  const futureDate = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bookings-api-int-'));
    db = createDatabase(path.join(tempDir, 'test.db'));

    const userRepo = new UserRepository(db);
    const authService = new AuthService(userRepo, jwtSecret);

    await authService.ensureAdmin({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123!'
    });
    adminToken = (
      await authService.login({ email: 'admin@example.com', password: 'AdminPassword123!' })
    ).token;

    user1Token = (
      await authService.register({
        name: 'User One',
        email: 'user1@example.com',
        password: 'Password123!'
      })
    ).token;

    user2Token = (
      await authService.register({
        name: 'User Two',
        email: 'user2@example.com',
        password: 'Password123!'
      })
    ).token;
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('books tickets, decrements seatsAvailable, and lists user bookings via GET /api/bookings/me', async () => {
    const app = createApp(db, { jwtSecret });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIVE-100',
        name: 'Indie Rock Fest',
        venue: 'Arena X',
        category: 'concert',
        dateTime: futureDate(14),
        ticketPrice: 60,
        seatsAvailable: 10
      });
    const eventId = evtRes.body.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body).toMatchObject({
      eventId,
      tickets: 2,
      unitPrice: 60,
      totalPrice: 120,
      status: 'confirmed'
    });

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(eventsRes.body[0].seatsAvailable).toBe(8);

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body).toHaveLength(1);
    expect(myBookingsRes.body[0]).toMatchObject({
      eventCode: 'LIVE-100',
      eventName: 'Indie Rock Fest',
      tickets: 2,
      totalPrice: 120,
      status: 'confirmed'
    });

    const user2BookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(user2BookingsRes.body).toHaveLength(0);
  });

  it('prevents overselling when concurrent requests compete for the last seats', async () => {
    const app = createApp(db, { jwtSecret });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RACE-1',
        name: 'Limited VIP Showcase',
        venue: 'Intimate Studio',
        category: 'concert',
        dateTime: futureDate(6),
        ticketPrice: 100,
        seatsAvailable: 3
      });
    const eventId = evtRes.body.id;

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 2 })
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(eventsRes.body[0].seatsAvailable).toBe(1);
  });

  it('rejects booking past events and invalid ticket counts', async () => {
    const app = createApp(db, { jwtSecret });

    const pastEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OLD-1',
        name: 'Yesterday Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastDate(1),
        ticketPrice: 40,
        seatsAvailable: 20
      });

    const pastBookRes = await request(app)
      .post(`/api/events/${pastEvt.body.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 1 });
    expect(pastBookRes.status).toBe(400);

    const futureEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'FUT-1',
        name: 'Future Show',
        venue: 'New Hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 40,
        seatsAvailable: 5
      });

    const badCountRes = await request(app)
      .post(`/api/events/${futureEvt.body.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 1.5 });
    expect(badCountRes.status).toBe(400);
  });

  it('POST /api/events/:id/add-seats allows Admin only (403 for standard user) and increases seats', async () => {
    const app = createApp(db, { jwtSecret });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ADD-50',
        name: 'Expanding Conf',
        venue: 'Convention Hall',
        category: 'conference',
        dateTime: futureDate(10),
        ticketPrice: 75,
        seatsAvailable: 20
      });
    const eventId = evtRes.body.id;

    const userAttempt = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ seats: 50 });
    expect(userAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.seatsAvailable).toBe(70);
  });

  it('POST /api/bookings/:id/cancel enforces ownership, restores seats, and blocks double cancellation', async () => {
    const app = createApp(db, { jwtSecret });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-100',
        name: 'Theatre Premiere',
        venue: 'Royal Stage',
        category: 'theatre',
        dateTime: futureDate(9),
        ticketPrice: 55,
        seatsAvailable: 15
      });
    const eventId = evtRes.body.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.id;

    const otherUserCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(otherUserCancel.status).toBe(403);

    const ownerCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(ownerCancel.status).toBe(200);
    expect(ownerCancel.body.status).toBe('cancelled');

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(eventsRes.body[0].seatsAvailable).toBe(15);

    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(doubleCancel.status).toBe(409);
  });
});
