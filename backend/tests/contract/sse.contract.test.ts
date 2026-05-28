import request from 'supertest';
import jwt from 'jsonwebtoken';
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

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const closeConnection = vi.fn();

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        }
    }
}));

vi.mock('../../src/services/sse.service.js', () => ({
    sseService: {
        get connectionCount() {
            return 0;
        },
        connect: vi.fn((userId: string, writable: { write(chunk: string): unknown; end(): unknown }) => {
            writable.write(
                `event: connected\ndata: ${JSON.stringify({
                    eventId: 'evt-test',
                    sentAt: now.toISOString(),
                    data: { userId, connectedAt: now.toISOString() }
                })}\n\n`
            );
            writable.end();

            return { id: 'conn-test', userId, close: closeConnection };
        })
    }
}));

const { createApp } = await import('../../src/app.js');
const { sseService } = await import('../../src/services/sse.service.js');

function authHeader() {
    const token = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('SSE API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'sse-contract-test-secret';
        users.length = 0;
        closeConnection.mockClear();
        users.push({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: now,
            updatedAt: now
        });
    });

    it('rejects SSE connections without authentication', async () => {
        const response = await request(createApp()).get('/api/sse').set('Accept', 'text/event-stream');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('opens an authenticated event stream with SSE headers and initial connected event', async () => {
        const response = await request(createApp())
            .get('/api/sse')
            .set('Authorization', authHeader())
            .set('Accept', 'text/event-stream');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('text/event-stream');
        expect(response.headers['cache-control']).toContain('no-cache');
        expect(response.text).toContain('event: connected');
        expect(response.text).toContain('"userId":"user-1"');
        expect(sseService.connectionCount).toBe(0);
        expect(closeConnection).toHaveBeenCalledTimes(1);
    });
});