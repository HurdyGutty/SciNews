import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireAuth } from '../../src/middleware/auth.middleware.js';
import { errorMiddleware } from '../../src/middleware/error.middleware.js';
import { prisma } from '../../src/models/prisma.js';

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn()
        }
    }
}));

function createProtectedApp() {
    const app = express();

    app.get('/protected', requireAuth, (req, res) => {
        res.status(200).json({ userId: req.user?.id, role: req.user?.role });
    });

    app.use(errorMiddleware);
    return app;
}

describe('requireAuth middleware', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'middleware-test-secret';
        vi.mocked(prisma.user.findUnique).mockReset();
    });

    it('rejects missing bearer tokens', async () => {
        const response = await request(createProtectedApp()).get('/protected');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid bearer tokens', async () => {
        const response = await request(createProtectedApp()).get('/protected').set('Authorization', 'Bearer invalid-token');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects blank bearer tokens', async () => {
        const response = await request(createProtectedApp()).get('/protected').set('Authorization', 'Bearer    ');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired bearer tokens', async () => {
        const token = jwt.sign({ sub: 'user-1', role: 'USER' }, 'middleware-test-secret', { expiresIn: -1 });

        const response = await request(createProtectedApp()).get('/protected').set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects bearer tokens without a subject', async () => {
        const token = jwt.sign({ role: 'USER' }, 'middleware-test-secret', { expiresIn: '15m' });

        const response = await request(createProtectedApp()).get('/protected').set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects valid bearer tokens for deleted users', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
        const token = jwt.sign({ sub: 'deleted-user', role: 'USER' }, 'middleware-test-secret', { expiresIn: '15m' });

        const response = await request(createProtectedApp()).get('/protected').set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('accepts valid bearer tokens and attaches the authenticated user', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        const token = jwt.sign({ sub: 'user-1', role: 'USER' }, 'middleware-test-secret', { expiresIn: '15m' });

        const response = await request(createProtectedApp()).get('/protected').set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ userId: 'user-1', role: 'USER' });
    });
});