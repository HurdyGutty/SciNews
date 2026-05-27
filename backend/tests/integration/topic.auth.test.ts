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

function createTopicAuthApp() {
    const app = express();

    app.get('/api/topics', requireAuth, (req, res) => {
        res.status(200).json({ topics: [], userId: req.user?.id });
    });

    app.post('/api/topics', requireAuth, express.json(), (req, res) => {
        res.status(201).json({ topic: { id: 'topic-1', name: req.body.name, isSubscribed: false } });
    });

    app.use(errorMiddleware);
    return app;
}

describe('topic endpoint authentication', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'topic-auth-test-secret';
        vi.mocked(prisma.user.findUnique).mockReset();
    });

    it('rejects protected topic endpoints without bearer auth', async () => {
        const response = await request(createTopicAuthApp()).get('/api/topics');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows a valid bearer token to access topic endpoints', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        const token = jwt.sign({ sub: 'user-1', role: 'USER' }, 'topic-auth-test-secret', { expiresIn: '15m' });

        const response = await request(createTopicAuthApp()).get('/api/topics').set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ topics: [], userId: 'user-1' });
    });
});