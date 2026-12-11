import type { DatabaseSync } from 'node:sqlite';
import type { UserRecord, UserRole } from '../types/auth.js';

interface RawUserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface CreateUserParams {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

/**
 * Persistence gateway for user records backed by SQLite.
 */
export class UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByEmail(email: string): UserRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash, role, created_at
         FROM users
         WHERE email = ?`
      )
      .get(email.trim().toLowerCase()) as RawUserRow | undefined;

    return row ? this.mapRow(row) : null;
  }

  findById(id: number): UserRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash, role, created_at
         FROM users
         WHERE id = ?`
      )
      .get(id) as RawUserRow | undefined;

    return row ? this.mapRow(row) : null;
  }

  create(params: CreateUserParams): UserRecord {
    const normalizedEmail = params.email.trim().toLowerCase();
    const result = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`
      )
      .run(params.name.trim(), normalizedEmail, params.passwordHash, params.role);

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created user');
    }
    return created;
  }

  private mapRow(row: RawUserRow): UserRecord {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at
    };
  }
}
