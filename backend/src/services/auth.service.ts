import type { User } from '@prisma/client';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { getBcryptCost, getJwtSecret } from '../config/env.js';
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

const DEFAULT_EXPIRES_IN_SECONDS = 7200;

export class AuthService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async register(input: RegisterInput): Promise<LoginResult> {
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

        const passwordHash = await bcrypt.hash(parsed.data.password, getBcryptCost());
        let user: User;
        try {
            user = await this.db.user.create({
                data: {
                    username: parsed.data.username,
                    email: parsed.data.email,
                    passwordHash
                }
            });
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Username or email already exists.');
            }

            throw error;
        }

        return this.toLoginResult(user);
    }

    async login(input: LoginInput): Promise<LoginResult> {
        const parsed = loginSchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const user = await this.db.user.findFirst({
            where: {
                email: parsed.data.email
            }
        });

        if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
            throw new AuthenticationError('Invalid credentials.');
        }

        return this.toLoginResult(user);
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

    private toLoginResult(user: User): LoginResult {
        return {
            accessToken: this.signAccessToken(user),
            tokenType: 'Bearer',
            expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
            user: this.toSafeUser(user)
        };
    }

    private signAccessToken(user: User): string {
        return jwt.sign({ sub: user.id, role: user.role }, getJwtSecret(), {
            expiresIn: DEFAULT_EXPIRES_IN_SECONDS
        });
    }
}

export const authService = new AuthService();

function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}