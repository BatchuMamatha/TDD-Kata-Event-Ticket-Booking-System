import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchFilters,
  UpdateEventInput
} from '../types/event.js';

interface RawEventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

const EVENT_COLUMNS = `
  id, event_code, name, venue, category, date_time,
  ticket_price, seats_available, created_at, updated_at
`;

/**
 * Persistence gateway for event catalog records backed by SQLite.
 */
export class EventRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: number): EventRecord | null {
    const row = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
      .get(id) as RawEventRow | undefined;

    return row ? this.mapRow(row) : null;
  }

  findByEventCode(eventCode: string): EventRecord | null {
    const row = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE LOWER(event_code) = LOWER(?)`)
      .get(eventCode.trim()) as RawEventRow | undefined;

    return row ? this.mapRow(row) : null;
  }

  findUpcoming(nowIso: string, includePast = false): EventRecord[] {
    const sql = includePast
      ? `SELECT ${EVENT_COLUMNS} FROM events ORDER BY date_time ASC`
      : `SELECT ${EVENT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`;

    const rows = (
      includePast ? this.db.prepare(sql).all() : this.db.prepare(sql).all(nowIso)
    ) as unknown as RawEventRow[];

    return rows.map((row) => this.mapRow(row));
  }

  search(filters: EventSearchFilters, nowIso: string): EventRecord[] {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(nowIso);
    }

    if (filters.name) {
      conditions.push("LOWER(name) LIKE ? ESCAPE '\\'");
      params.push(this.toLikePattern(filters.name));
    }

    if (filters.venue) {
      conditions.push("LOWER(venue) LIKE ? ESCAPE '\\'");
      params.push(this.toLikePattern(filters.venue));
    }

    if (filters.category) {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category.trim());
    }

    if (filters.startDate) {
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }

    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }

    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT ${EVENT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`;

    const rows = this.db.prepare(sql).all(...params) as unknown as RawEventRow[];
    return rows.map((row) => this.mapRow(row));
  }

  create(input: CreateEventInput): EventRecord {
    const result = this.db
      .prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.eventCode.trim(),
        input.name.trim(),
        input.venue.trim(),
        input.category.trim().toLowerCase(),
        input.dateTime,
        input.ticketPrice,
        input.seatsAvailable
      );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created event');
    }
    return created;
  }

  update(id: number, input: UpdateEventInput): EventRecord | null {
    const columnMap: Array<[keyof UpdateEventInput, string, (val: unknown) => SQLInputValue]> = [
      ['eventCode', 'event_code', (v) => String(v).trim()],
      ['name', 'name', (v) => String(v).trim()],
      ['venue', 'venue', (v) => String(v).trim()],
      ['category', 'category', (v) => String(v).trim().toLowerCase()],
      ['dateTime', 'date_time', (v) => String(v)],
      ['ticketPrice', 'ticket_price', (v) => Number(v)],
      ['seatsAvailable', 'seats_available', (v) => Number(v)]
    ];

    const assignments: string[] = [];
    const params: SQLInputValue[] = [];

    for (const [key, column, transform] of columnMap) {
      if (input[key] !== undefined) {
        assignments.push(`${column} = ?`);
        params.push(transform(input[key]));
      }
    }

    if (assignments.length === 0) {
      return this.findById(id);
    }

    assignments.push(`updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`);
    params.push(id);

    const result = this.db
      .prepare(`UPDATE events SET ${assignments.join(', ')} WHERE id = ?`)
      .run(...params);

    if (result.changes === 0) {
      return null;
    }

    return this.findById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  deductSeatsIfAvailable(eventId: number, tickets: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE events
         SET seats_available = seats_available - ?,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND seats_available >= ?`
      )
      .run(tickets, eventId, tickets);

    return Number(result.changes) > 0;
  }

  addSeats(eventId: number, seats: number): EventRecord | null {
    const result = this.db
      .prepare(
        `UPDATE events
         SET seats_available = seats_available + ?,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
      .run(seats, eventId);

    if (Number(result.changes) === 0) {
      return null;
    }

    return this.findById(eventId);
  }

  private toLikePattern(raw: string): string {
    const escaped = raw.trim().toLowerCase().replace(/[\\%_]/g, '\\$&');
    return `%${escaped}%`;
  }

  private mapRow(row: RawEventRow): EventRecord {
    return {
      id: row.id,
      eventCode: row.event_code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      dateTime: row.date_time,
      ticketPrice: row.ticket_price,
      seatsAvailable: row.seats_available,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
