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

describe('Events API Integration Tests (/api/events)', () => {
  let tempDir: string;
  let db: DatabaseSync;
  let adminToken: string;
  let userToken: string;
  const jwtSecret = 'events-integration-secret';

  const futureDate = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-api-int-'));
    db = createDatabase(path.join(tempDir, 'test.db'));

    const userRepo = new UserRepository(db);
    const authService = new AuthService(userRepo, jwtSecret);
    await authService.ensureAdmin({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'AdminPassword123!'
    });
    const adminLogin = await authService.login({
      email: 'admin@example.com',
      password: 'AdminPassword123!'
    });
    adminToken = adminLogin.token;

    const userReg = await authService.register({
      name: 'Standard User',
      email: 'user@example.com',
      password: 'UserPassword123!'
    });
    userToken = userReg.token;
  });

  afterEach(() => {
    closeDatabase(db);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('requires authentication for all /api/events routes (401 without token)', async () => {
    const app = createApp(db, { jwtSecret });

    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events/search?name=test')).status).toBe(401);
    expect((await request(app).post('/api/events').send({})).status).toBe(401);
  });

  it('enforces Admin-only access for POST, PUT, and DELETE /api/events (403 for standard user)', async () => {
    const app = createApp(db, { jwtSecret });

    const createAsUser = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'USR-1',
        name: 'Blocked Event',
        venue: 'Nowhere',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 100
      });
    expect(createAsUser.status).toBe(403);

    const createAsAdmin = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ADM-1',
        name: 'Admin Concert',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 100
      });
    expect(createAsAdmin.status).toBe(201);
    const eventId = createAsAdmin.body.id;

    const updateAsUser = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' });
    expect(updateAsUser.status).toBe(403);

    const deleteAsUser = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(deleteAsUser.status).toBe(403);
  });

  it('supports full Admin CRUD lifecycle and rejects duplicate eventCode with 409', async () => {
    const app = createApp(db, { jwtSecret });

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CRAFT-101',
        name: 'Clean Code Live',
        venue: 'Tech Park',
        category: 'conference',
        dateTime: futureDate(7),
        ticketPrice: 80,
        seatsAvailable: 120
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.eventCode).toBe('CRAFT-101');

    const dupRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CRAFT-101',
        name: 'Another Event',
        venue: 'Other Hall',
        category: 'conference',
        dateTime: futureDate(8),
        ticketPrice: 40,
        seatsAvailable: 50
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);

    const updateRes = await request(app)
      .put(`/api/events/${createRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ venue: 'Updated Tech Arena', ticketPrice: 95 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.venue).toBe('Updated Tech Arena');
    expect(updateRes.body.ticketPrice).toBe(95);

    const deleteRes = await request(app)
      .delete(`/api/events/${createRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const afterDeleteRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterDeleteRes.body).toHaveLength(0);
  });

  it('GET /api/events/search filters by name, venue, category, date range, and price range', async () => {
    const app = createApp(db, { jwtSecret });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'JAZZ-01',
        name: 'Blue Note Jazz',
        venue: 'Hyderabad Amphitheatre',
        category: 'concert',
        dateTime: '2027-05-10T19:00:00.000Z',
        ticketPrice: 40,
        seatsAvailable: 90
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SPORTS-01',
        name: 'Premier Cricket Night',
        venue: 'Hyderabad Stadium',
        category: 'sports',
        dateTime: '2027-06-15T18:00:00.000Z',
        ticketPrice: 150,
        seatsAvailable: 500
      });

    const searchByVenueAndMaxPrice = await request(app)
      .get('/api/events/search?venue=hyderabad&maxPrice=60')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchByVenueAndMaxPrice.status).toBe(200);
    expect(searchByVenueAndMaxPrice.body.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'JAZZ-01'
    ]);

    const searchByCategoryAndDate = await request(app)
      .get('/api/events/search?category=sports&startDate=2027-06-01&endDate=2027-06-30')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchByCategoryAndDate.status).toBe(200);
    expect(searchByCategoryAndDate.body.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SPORTS-01'
    ]);

    const invalidPriceRange = await request(app)
      .get('/api/events/search?minPrice=200&maxPrice=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidPriceRange.status).toBe(400);
  });
});
