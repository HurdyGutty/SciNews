import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type MockUser = {
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    role: 'USER' | 'ADMIN';
    createdAt: Date;
    updatedAt: Date;
};

const users: MockUser[] = [];

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findFirst: vi.fn(async ({ where }) => {
                if (where?.email) {
                    return users.find((user) => user.email === where.email) ?? null;
                }

                const clauses = where?.OR ?? [];
                return users.find((user) =>
                    clauses.some((clause: Partial<MockUser>) =>
                        (clause.username !== undefined && user.username === clause.username) ||
                        (clause.email !== undefined && user.email === clause.email)
                    )
                ) ?? null;
            }),
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null),
            create: vi.fn(async ({ data }) => {
                const now = new Date('2026-05-27T00:00:00.000Z');
                const user: MockUser = {
                    id: `user-${users.length + 1}`,
                    username: data.username,
                    email: data.email,
                    passwordHash: data.passwordHash,
                    role: 'USER',
                    createdAt: now,
                    updatedAt: now
                };
                users.push(user);
                return user;
            })
        }
    }
}));

const { createApp } = await import('../../src/app.js');

function api() {
    return request(createApp());
}

describe('auth API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'contract-test-secret';
        process.env.BCRYPT_COST = '4';
        users.length = 0;
    });

    it('registers a user, returns a bearer token, and never exposes password data', async () => {
        const response = await api().post('/api/auth/register').send({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        expect(response.status).toBe(201);
        expect(response.body.accessToken).toEqual(expect.any(String));
        expect(response.body.tokenType).toBe('Bearer');
        expect(response.body.expiresIn).toBe(7200);
        expect(response.body.user).toMatchObject({
            username: 'alice',
            email: 'alice@example.com',
            role: 'USER'
        });
        expect(response.body.user).not.toHaveProperty('password');
        expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects duplicate registration with conflict', async () => {
        await api().post('/api/auth/register').send({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        const response = await api().post('/api/auth/register').send({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('CONFLICT');
    });

    it('logs in with email and returns bearer token plus safe profile', async () => {
        await api().post('/api/auth/register').send({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        const response = await api().post('/api/auth/login').send({
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        expect(response.status).toBe(200);
        expect(response.body.accessToken).toEqual(expect.any(String));
        expect(response.body.tokenType).toBe('Bearer');
        expect(response.body.user.email).toBe('alice@example.com');
        expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('returns the current user for a valid bearer token', async () => {
        await api().post('/api/auth/register').send({
            username: 'alice',
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });
        const login = await api().post('/api/auth/login').send({
            email: 'alice@example.com',
            password: 'StrongPass1!'
        });

        const response = await api().get('/api/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.user).toMatchObject({ username: 'alice', email: 'alice@example.com' });
        expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects /me without a bearer token', async () => {
        const response = await api().get('/api/auth/me');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
});