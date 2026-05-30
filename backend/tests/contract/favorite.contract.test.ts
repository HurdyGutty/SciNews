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

type MockPaper = {
    id: string;
    title: string;
    authors: string[];
    publishDate: Date;
    sourceLink: string;
    summary: string | null;
};

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const papers: MockPaper[] = [];
const favorites = new Set<string>();

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        },
        paper: {
            findUnique: vi.fn(async ({ where }) => papers.find((paper) => paper.id === where.id) ?? null)
        },
        favorite: {
            upsert: vi.fn(async ({ where, create }) => {
                const { userId, paperId } = where.userId_paperId;
                favorites.add(`${userId}:${paperId}`);
                return { ...create, createdAt: now };
            }),
            deleteMany: vi.fn(async ({ where }) => {
                const deleted = favorites.delete(`${where.userId}:${where.paperId}`);
                return { count: deleted ? 1 : 0 };
            }),
            findMany: vi.fn(async ({ where, skip = 0, take = 20 }) =>
                [...favorites]
                    .filter((key) => key.startsWith(`${where.userId}:`))
                    .map((key) => key.split(':')[1])
                    .map((paperId) => ({
                        userId: where.userId,
                        paperId,
                        createdAt: now,
                        paper: papers.find((paper) => paper.id === paperId)!
                    }))
                    .slice(skip, skip + take)
            ),
            count: vi.fn(async ({ where }) => [...favorites].filter((key) => key.startsWith(`${where.userId}:`)).length)
        }
    }
}));

const { createApp } = await import('../../src/app.js');

function api() {
    return request(createApp());
}

function authHeader(userId = 'user-1') {
    const token = jwt.sign({ sub: userId, role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('favorite API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'favorite-contract-test-secret';
        users.length = 0;
        papers.length = 0;
        favorites.clear();

        users.push(
            {
                id: 'user-1',
                username: 'alice',
                email: 'alice@example.com',
                passwordHash: 'hash',
                role: 'USER',
                createdAt: now,
                updatedAt: now
            },
            {
                id: 'user-2',
                username: 'bob',
                email: 'bob@example.com',
                passwordHash: 'hash',
                role: 'USER',
                createdAt: now,
                updatedAt: now
            }
        );

        papers.push({
            id: '2401.12345',
            title: 'Example Paper Title',
            authors: ['Alice Nguyen'],
            publishDate: new Date('2026-05-01T00:00:00.000Z'),
            sourceLink: 'https://arxiv.org/abs/2401.12345',
            summary: 'Short generated summary.'
        });
    });

    it('rejects favorite endpoints without authentication', async () => {
        const response = await api().get('/api/favorites');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('favorites, lists, and unfavorites papers idempotently for the current user', async () => {
        const favorited = await api().post('/api/papers/2401.12345/favorite').set('Authorization', authHeader());
        const duplicateFavorite = await api().post('/api/papers/2401.12345/favorite').set('Authorization', authHeader());

        expect(favorited.status).toBe(200);
        expect(favorited.body).toEqual({ paperId: '2401.12345', favorited: true });
        expect(duplicateFavorite.status).toBe(200);
        expect(favorites.size).toBe(1);

        await api().post('/api/papers/2401.12345/favorite').set('Authorization', authHeader('user-2'));

        const list = await api().get('/api/favorites?page=1&pageSize=20').set('Authorization', authHeader());
        expect(list.status).toBe(200);
        expect(list.body).toMatchObject({ page: 1, pageSize: 20, totalItems: 1, totalPages: 1 });
        expect(list.body.items[0]).toMatchObject({
            paperId: '2401.12345',
            paper: {
                id: '2401.12345',
                title: 'Example Paper Title',
                authors: ['Alice Nguyen'],
                sourceLink: 'https://arxiv.org/abs/2401.12345',
                summary: 'Short generated summary.'
            }
        });

        const unfavorited = await api().delete('/api/papers/2401.12345/favorite').set('Authorization', authHeader());
        const duplicateUnfavorite = await api().delete('/api/papers/2401.12345/favorite').set('Authorization', authHeader());

        expect(unfavorited.status).toBe(200);
        expect(unfavorited.body).toEqual({ paperId: '2401.12345', favorited: false });
        expect(duplicateUnfavorite.status).toBe(200);
        expect(favorites.has('user-1:2401.12345')).toBe(false);
        expect(favorites.has('user-2:2401.12345')).toBe(true);
    });

    it('returns not found when favoriting a missing paper', async () => {
        const response = await api().post('/api/papers/missing-paper/favorite').set('Authorization', authHeader());

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe('NOT_FOUND');
    });
});