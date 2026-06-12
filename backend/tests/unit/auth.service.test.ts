import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthenticationError, ConflictError, ValidationServiceError } from '../../src/services/errors.js';
import { AuthService } from '../../src/services/auth.service.ts';

const now = new Date('2026-05-27T00:00:00.000Z');

function createUser(overrides: Record<string, unknown> = {}) {
    return {
        id: 'user-1',
        username: 'alice',
        email: 'alice@example.com',
        passwordHash: '$2a$10$hash',
        role: 'USER',
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

function createDbMock() {
    return {
        user: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn()
        }
    };
}

describe('AuthService', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'unit-test-secret';
        vi.restoreAllMocks();
    });

    it('rejects weak registration passwords before persistence', async () => {
        const db = createDbMock();
        const service = new AuthService(db as never);

        await expect(
            service.register({ username: 'alice', email: 'alice@example.com', password: 'weak' })
        ).rejects.toBeInstanceOf(ValidationServiceError);
        expect(db.user.create).not.toHaveBeenCalled();
    });

    it('hashes passwords and returns a token with safe profile on registration', async () => {
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(null);
        db.user.create.mockImplementation(async ({ data }) => createUser({ passwordHash: data.passwordHash }));
        const service = new AuthService(db as never);

        const result = await service.register({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        expect(db.user.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                username: 'alice',
                email: 'alice@example.com',
                passwordHash: expect.any(String)
            })
        });
        expect(result.accessToken).toEqual(expect.any(String));
        expect(result.tokenType).toBe('Bearer');
        expect(result.expiresIn).toBe(7200);
        expect(result.user).not.toHaveProperty('passwordHash');
        expect(result.user).toMatchObject({ username: 'alice', email: 'alice@example.com', role: 'USER' });
    });

    it('normalizes registration email before persistence', async () => {
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(null);
        db.user.create.mockImplementation(async ({ data }) => createUser({ email: data.email, passwordHash: data.passwordHash }));
        const service = new AuthService(db as never);

        await service.register({
            username: 'alice',
            email: 'Alice@Example.COM',
            password: 'StrongPass1!'
        });

        expect(db.user.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ email: 'alice@example.com' })
        });
    });

    it('rejects duplicate username or email registration', async () => {
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(createUser());
        const service = new AuthService(db as never);

        await expect(
            service.register({ username: 'alice', email: 'alice@example.com', password: 'StrongPass1!' })
        ).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps database unique constraint races to duplicate registration conflicts', async () => {
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(null);
        db.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '5.22.0'
        }));
        const service = new AuthService(db as never);

        await expect(
            service.register({ username: 'alice', email: 'alice@example.com', password: 'StrongPass1!' })
        ).rejects.toBeInstanceOf(ConflictError);
    });

    it('logs in with email and returns token with safe profile', async () => {
        const passwordHash = await bcrypt.hash('StrongPass1!', 4);
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(createUser({ passwordHash }));
        const service = new AuthService(db as never);

        const result = await service.login({ email: 'alice@example.com', password: 'StrongPass1!' });

        expect(db.user.findFirst).toHaveBeenCalledWith({ where: { email: 'alice@example.com' } });
        expect(result.accessToken).toEqual(expect.any(String));
        expect(result.tokenType).toBe('Bearer');
        expect(result.expiresIn).toBe(7200);
        expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('normalizes login email before lookup', async () => {
        const passwordHash = await bcrypt.hash('StrongPass1!', 4);
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(createUser({ passwordHash }));
        const service = new AuthService(db as never);

        await service.login({ email: 'ALICE@EXAMPLE.COM', password: 'StrongPass1!' });

        expect(db.user.findFirst).toHaveBeenCalledWith({ where: { email: 'alice@example.com' } });
    });

    it('rejects invalid login input before lookup', async () => {
        const db = createDbMock();
        const service = new AuthService(db as never);

        await expect(service.login({ email: 'not-an-email', password: 'StrongPass1!' })).rejects.toBeInstanceOf(
            ValidationServiceError
        );
        expect(db.user.findFirst).not.toHaveBeenCalled();
    });

    it('rejects invalid login credentials without revealing which field failed', async () => {
        const db = createDbMock();
        db.user.findFirst.mockResolvedValue(null);
        const service = new AuthService(db as never);

        await expect(service.login({ email: 'missing@example.com', password: 'StrongPass1!' })).rejects.toBeInstanceOf(
            AuthenticationError
        );
    });
});