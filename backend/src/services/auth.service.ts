import type { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from '../validators/auth.schema.js';
import { AuthenticationError, ConflictError, NotFoundError, ValidationServiceError } from './errors.js';

export type SafeUserProfile = Omit<User, 'passwordHash'>;

export type LoginResult = {
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
    user: SafeUserProfile;
};

const DEFAULT_EXPIRES_IN_SECONDS = 900;

export class AuthService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async register(input: RegisterInput): Promise<SafeUserProfile> {
        const parsed = registerSchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const existing = await this.db.user.findFirst({
            where: {
                OR: [{ username: parsed.data.username }, { email: parsed.data.email }]
            }
        });
        if (existing) {
            throw new ConflictError('Username or email already exists.');
        }

        const passwordHash = await bcrypt.hash(parsed.data.password, this.getBcryptCost());
        const user = await this.db.user.create({
            data: {
                username: parsed.data.username,
                email: parsed.data.email,
                passwordHash
            }
        });

        return this.toSafeUser(user);
    }

    async login(input: LoginInput): Promise<LoginResult> {
        const parsed = loginSchema.parse(input);
        const identifier = parsed.identifier;
        const normalizedIdentifier = identifier.toLowerCase();

        const user = await this.db.user.findFirst({
            where: {
                OR: [{ username: identifier }, { email: normalizedIdentifier }]
            }
        });

        if (!user || !(await bcrypt.compare(parsed.password, user.passwordHash))) {
            throw new AuthenticationError('Invalid credentials.');
        }

        return {
            accessToken: this.signAccessToken(user),
            tokenType: 'Bearer',
            expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
            user: this.toSafeUser(user)
        };
    }

    async getCurrentUser(userId: string): Promise<SafeUserProfile> {
        const user = await this.db.user.findUnique({ where: { id: userId } });
        if (!user) {
            throw new NotFoundError('User not found.');
        }

        return this.toSafeUser(user);
    }

    toSafeUser(user: User): SafeUserProfile {
        const { passwordHash: _passwordHash, ...safeUser } = user;
        return safeUser;
    }

    private signAccessToken(user: User): string {
        return jwt.sign({ sub: user.id, role: user.role }, this.getJwtSecret(), {
            expiresIn: DEFAULT_EXPIRES_IN_SECONDS
        });
    }

    private getJwtSecret(): string {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            throw new Error('JWT_SECRET is required.');
        }
        return secret;
    }

    private getBcryptCost(): number {
        return Number(process.env.BCRYPT_COST ?? 12);
    }
}

export const authService = new AuthService();