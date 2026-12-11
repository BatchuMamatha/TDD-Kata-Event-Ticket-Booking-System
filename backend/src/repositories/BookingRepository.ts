import type { DatabaseSync } from 'node:sqlite';
import type {
  BookingRecord,
  BookingStatus,
  BookingWithEventRecord
} from '../types/booking.js';

interface RawBookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  unit_price: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface RawBookingWithEventRow extends RawBookingRow {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date_time: string;
}

export interface CreateBookingParams {
  userId: number;
  eventId: number;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
}

/**
 * Persistence gateway for booking records and event-joined user history.
 */
export class BookingRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: number): BookingRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, user_id, event_id, tickets, unit_price, total_price, booked_at, status
         FROM bookings
         WHERE id = ?`
      )
      .get(id) as RawBookingRow | undefined;

    return row ? this.mapRow(row) : null;
  }

  findByUserIdWithEvent(userId: number): BookingWithEventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT b.id, b.user_id, b.event_id, b.tickets, b.unit_price, b.total_price,
                b.booked_at, b.status,
                e.event_code, e.name AS event_name, e.venue, e.category,
                e.date_time AS event_date_time
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`
      )
      .all(userId) as unknown as RawBookingWithEventRow[];

    return rows.map((row) => ({
      ...this.mapRow(row),
      eventCode: row.event_code,
      eventName: row.event_name,
      venue: row.venue,
      category: row.category,
      eventDateTime: row.event_date_time
    }));
  }

  create(params: CreateBookingParams): BookingRecord {
    const result = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(
        params.userId,
        params.eventId,
        params.tickets,
        params.unitPrice,
        params.totalPrice
      );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created booking');
    }
    return created;
  }

  markCancelledIfConfirmed(id: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled'
         WHERE id = ? AND status = 'confirmed'`
      )
      .run(id);

    return Number(result.changes) > 0;
  }

  private mapRow(row: RawBookingRow): BookingRecord {
    return {
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      unitPrice: row.unit_price,
      totalPrice: row.total_price,
      bookedAt: row.booked_at,
      status: row.status
    };
  }
}
