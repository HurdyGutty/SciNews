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
    abstract: string;
    authors: string[];
    categories: string[];
    publishDate: Date;
    sourceLink: string;
    pdfLink: string | null;
    summary: string | null;
    createdAt: Date;
    updatedAt: Date;
    topics: Array<{ topic: { id: string; name: string } }>;
    favoritedBy: Array<{ userId: string }>;
};

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const papers: MockPaper[] = [];
const subscriptions: Array<{ userId: string; topicId: string }> = [];

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        },
        userTopic: {
            findMany: vi.fn(async ({ where }) => subscriptions.filter((subscription) => subscription.userId === where.userId))
        },
        paper: {
            findUnique: vi.fn(async ({ where }) => papers.find((paper) => paper.id === where.id) ?? null),
            findMany: vi.fn(async () => papers)
        }
    }
}));

const { createApp } = await import('../../src/app.js');

function api() {
    return request(createApp());
}

function authHeader() {
    const token = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('insight API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'insight-contract-test-secret';
        users.length = 0;
        papers.length = 0;
        subscriptions.length = 0;

        users.push({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: now,
            updatedAt: now
        });

        papers.push(
            createPaper({
                id: 'paper-1',
                title: 'Graph Neural Networks for Molecules',
                abstract: 'Graph learning over molecule structures.',
                categories: ['cs.LG'],
                topics: [{ topic: { id: 'topic-ml', name: 'Machine Learning' } }],
                favoritedBy: [{ userId: 'user-1' }, { userId: 'user-2' }]
            }),
            createPaper({
                id: 'paper-2',
                title: 'Graph Neural Networks for Molecular Data',
                abstract: 'Graph learning over molecular structures.',
                categories: ['cs.LG'],
                topics: [{ topic: { id: 'topic-ml', name: 'Machine Learning' } }]
            }),
            createPaper({
                id: 'paper-3',
                title: 'Robotics Motion Planning',
                abstract: 'Planning safe robot trajectories.',
                categories: ['cs.RO'],
                topics: [{ topic: { id: 'topic-robotics', name: 'Robotics' } }]
            })
        );
    });

    it.each([
        '/api/insights/papers/must-read',
        '/api/insights/topics/trends',
        '/api/insights/papers/duplicates',
        '/api/insights/papers/paper-1/related'
    ])('rejects %s without authentication', async (path) => {
        const response = await api().get(path);

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns related papers for a source paper', async () => {
        const response = await api().get('/api/insights/papers/paper-1/related?limit=2').set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body.related).toHaveLength(2);
        expect(response.body.related[0]).toMatchObject({ paperId: 'paper-2' });
    });

    it('returns not found when requesting related papers for a missing source paper', async () => {
        const response = await api().get('/api/insights/papers/missing-paper/related').set('Authorization', authHeader());

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('returns topic trends and must-read papers', async () => {
        const trends = await api().get('/api/insights/topics/trends?since=2026-01-01').set('Authorization', authHeader());
        const mustRead = await api().get('/api/insights/papers/must-read?limit=2').set('Authorization', authHeader());

        expect(trends.status).toBe(200);
        expect(trends.body.trends[0]).toMatchObject({ topicId: 'topic-ml', topicName: 'Machine Learning', paperCount: 2 });
        expect(mustRead.status).toBe(200);
        expect(mustRead.body.items).toHaveLength(2);
        expect(mustRead.body.items[0]).toHaveProperty('score');
    });

    it('applies the since filter when returning topic trends', async () => {
        papers.push(
            createPaper({
                id: 'paper-4',
                title: 'Old Bioinformatics Paper',
                abstract: 'Older biology data systems.',
                categories: ['q-bio.QM'],
                publishDate: new Date('2025-01-01T00:00:00.000Z'),
                topics: [{ topic: { id: 'topic-bio', name: 'Bioinformatics' } }]
            })
        );

        const response = await api().get('/api/insights/topics/trends?since=2026-01-01').set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body.trends).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ topicId: 'topic-ml', paperCount: 2 }),
                expect.objectContaining({ topicId: 'topic-bio', paperCount: 0 })
            ])
        );
    });

    it('returns duplicate candidates', async () => {
        const response = await api().get('/api/insights/papers/duplicates?threshold=0.3').set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body.candidates).toHaveLength(1);
        expect(response.body.candidates[0]).toMatchObject({ leftPaperId: 'paper-1', rightPaperId: 'paper-2' });
    });

    it('validates insight query parameters', async () => {
        const invalidThreshold = await api().get('/api/insights/papers/duplicates?threshold=2').set('Authorization', authHeader());
        const invalidLimit = await api().get('/api/insights/papers/must-read?limit=0').set('Authorization', authHeader());
        const invalidSince = await api().get('/api/insights/topics/trends?since=not-a-date').set('Authorization', authHeader());

        expect(invalidThreshold.status).toBe(400);
        expect(invalidThreshold.body.error.code).toBe('VALIDATION_ERROR');

        expect(invalidLimit.status).toBe(400);
        expect(invalidLimit.body.error.code).toBe('VALIDATION_ERROR');

        expect(invalidSince.status).toBe(400);
        expect(invalidSince.body.error.code).toBe('VALIDATION_ERROR');
    });
});

function createPaper(overrides: Partial<MockPaper>): MockPaper {
    return {
        id: 'paper',
        title: 'Paper',
        abstract: 'Abstract',
        authors: ['Alice'],
        categories: [],
        publishDate: now,
        sourceLink: 'https://arxiv.org/abs/paper',
        pdfLink: null,
        summary: null,
        createdAt: now,
        updatedAt: now,
        topics: [],
        favoritedBy: [],
        ...overrides
    };
}