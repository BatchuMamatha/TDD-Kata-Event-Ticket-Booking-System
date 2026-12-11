import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';
import type { UserRepository } from '../repositories/UserRepository.js';
import type {
  AuthResult,
  LoginInput,
  PublicUser,
  RegisterInput,
  UserRecord
} from '../types/auth.js';

const SALT_ROUNDS = 10;

/**
 * Handles user registration, credential verification, JWT issuance,
 * and idempotent admin account provisioning.
 */
export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string = '24h'
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = this.normalizeEmail(input.email);
    const existing = this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const created = await this.createUserWithRole(input, normalizedEmail, 'user');
    return this.buildAuthResult(created);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = this.normalizeEmail(input.email);
    const user = this.userRepo.findByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthResult(user);
  }

  async ensureAdmin(input: RegisterInput): Promise<PublicUser> {
    const normalizedEmail = this.normalizeEmail(input.email);
    const existing = this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      return this.toPublicUser(existing);
    }

    const admin = await this.createUserWithRole(input, normalizedEmail, 'admin');
    return this.toPublicUser(admin);
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async createUserWithRole(
    input: RegisterInput,
    normalizedEmail: string,
    role: 'user' | 'admin'
  ): Promise<UserRecord> {
    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    return this.userRepo.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role
    });
  }

  private buildAuthResult(user: UserRecord): AuthResult {
    const signOptions: SignOptions = {
      expiresIn: this.jwtExpiresIn as SignOptions['expiresIn']
    };
    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      this.jwtSecret,
      signOptions
    );

    return {
      token,
      user: this.toPublicUser(user)
    };
  }

  private toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt
    };
  }
}
