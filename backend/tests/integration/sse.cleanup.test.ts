import http from 'node:http';

import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
        connect: vi.fn((userId: string, writable: { write(chunk: string): unknown }) => {
            writable.write(
                `event: connected\ndata: ${JSON.stringify({
                    eventId: 'evt-cleanup-test',
                    sentAt: now.toISOString(),
                    data: { userId, connectedAt: now.toISOString() }
                })}\n\n`
            );

            return { id: 'conn-cleanup-test', userId, close: closeConnection };
        })
    }
}));

const { createApp } = await import('../../src/app.js');
const { sseService } = await import('../../src/services/sse.service.js');

describe('SSE cleanup integration', () => {
    let server: http.Server;

    beforeEach(() => {
        process.env.JWT_SECRET = 'sse-cleanup-test-secret';
        users.length = 0;
        closeConnection.mockClear();
        vi.mocked(sseService.connect).mockClear();
        users.push({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: now,
            updatedAt: now
        });
        server = createApp().listen(0);
    });

    afterEach(async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve();
            });
        });
    });

    it('closes the registered SSE connection when the client disconnects', async () => {
        const token = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
        const address = server.address();

        if (!address || typeof address === 'string') {
            throw new Error('Expected HTTP server to listen on a TCP port.');
        }

        await new Promise<void>((resolve, reject) => {
            const request = http.request(
                {
                    hostname: '127.0.0.1',
                    port: address.port,
                    path: '/api/sse',
                    method: 'GET',
                    headers: {
                        Accept: 'text/event-stream',
                        Authorization: `Bearer ${token}`
                    }
                },
                (response) => {
                    expect(response.statusCode).toBe(200);
                    expect(response.headers['content-type']).toContain('text/event-stream');

                    response.once('data', async () => {
                        request.destroy();
                        try {
                            await waitForCloseConnection();
                            expect(sseService.connect).toHaveBeenCalledTimes(1);
                            expect(closeConnection).toHaveBeenCalledTimes(1);
                            resolve();
                        } catch (error) {
                            reject(error);
                        }
                    });
                }
            );

            request.on('error', (error) => {
                if (closeConnection.mock.calls.length > 0) {
                    resolve();
                    return;
                }

                reject(error);
            });
            request.end();
        });
    });
});

async function waitForCloseConnection(): Promise<void> {
    const startedAt = Date.now();

    while (closeConnection.mock.calls.length === 0) {
        if (Date.now() - startedAt > 500) {
            throw new Error('Timed out waiting for SSE cleanup.');
        }

        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}