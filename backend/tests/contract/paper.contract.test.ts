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

type MockTopic = {
    id: string;
    name: string;
    users: { userId: string }[];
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
    topics: { topicId: string; topic: MockTopic }[];
    favoritedBy: { userId: string }[];
};

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const papers: MockPaper[] = [];
const fetchForTrackedTopics = vi.fn(async () => [
    { topicId: 'topic-1', fetchedCount: 2, createdCount: 1, deduplicatedCount: 1 }
]);
const summarize = vi.fn(async ({ abstract }: { paperId: string; abstract: string }) => ({
    summary: `Generated summary: ${abstract.slice(0, 24)}`
}));

function matchesPaperWhere(paper: MockPaper, where: Record<string, unknown> = {}): boolean {
    if (Array.isArray(where.AND)) {
        return where.AND.every((filter) => matchesPaperWhere(paper, filter as Record<string, unknown>));
    }

    const id = typeof where.id === 'string' ? where.id : undefined;
    const keyword = where.OR && Array.isArray(where.OR) ? String((where.OR[0] as { title?: { contains?: string } }).title?.contains ?? '').toLowerCase() : undefined;
    const topicFilter = (where.topics as { some?: { topicId?: string; topic?: { users?: { some?: { userId?: string } } } } } | undefined)?.some;
    const category = (where.categories as { has?: string } | undefined)?.has;
    const author = (where.authors as { path?: string[]; string_contains?: string } | undefined)?.string_contains?.toLowerCase();
    const publishDate = where.publishDate as { gte?: Date; lte?: Date } | undefined;

    return (
        (!id || paper.id === id) &&
        (!keyword || paper.title.toLowerCase().includes(keyword) || paper.abstract.toLowerCase().includes(keyword)) &&
        (!topicFilter || paper.topics.some(({ topicId, topic }) =>
            (!topicFilter.topicId || topicId === topicFilter.topicId) &&
            (!topicFilter.topic?.users?.some?.userId || topic.users.some((user) => user.userId === topicFilter.topic?.users?.some?.userId))
        )) &&
        (!category || paper.categories.includes(category)) &&
        (!author || paper.authors.some((item) => item.toLowerCase().includes(author))) &&
        (!publishDate?.gte || paper.publishDate >= publishDate.gte) &&
        (!publishDate?.lte || paper.publishDate <= publishDate.lte)
    );
}

function applyPaperInclude(paper: MockPaper, include?: { topics?: { where?: { topic?: { users?: { some?: { userId?: string } } } } }; favoritedBy?: { where?: { userId?: string } } }) {
    const topicUserId = include?.topics?.where?.topic?.users?.some?.userId;
    const favoriteUserId = include?.favoritedBy?.where?.userId;

    return {
        ...paper,
        topics: topicUserId ? paper.topics.filter(({ topic }) => topic.users.some((user) => user.userId === topicUserId)) : paper.topics,
        favoritedBy: favoriteUserId ? paper.favoritedBy.filter((favorite) => favorite.userId === favoriteUserId) : paper.favoritedBy
    };
}

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        },
        paper: {
            findMany: vi.fn(async ({ where = {}, include, skip = 0, take = 20 } = {}) =>
                papers
                    .filter((paper) => matchesPaperWhere(paper, where))
                    .sort((left, right) => right.publishDate.getTime() - left.publishDate.getTime())
                    .map((paper) => applyPaperInclude(paper, include))
                    .slice(skip, skip + take)
            ),
            count: vi.fn(async ({ where = {} } = {}) => papers.filter((paper) => matchesPaperWhere(paper, where)).length),
            findUnique: vi.fn(async ({ where }) => papers.find((paper) => paper.id === where.id) ?? null),
            findFirst: vi.fn(async ({ where = {}, include } = {}) => {
                const paper = papers.find((item) => matchesPaperWhere(item, where));
                return paper ? applyPaperInclude(paper, include) : null;
            }),
            update: vi.fn(async ({ where, data }) => {
                const paper = papers.find((item) => item.id === where.id)!;
                Object.assign(paper, data, { updatedAt: now });
                return paper;
            })
        }
    }
}));

vi.mock('../../src/services/summarization.service.js', () => ({
    summarizationService: { summarize }
}));

vi.mock('../../src/services/fetch.service.js', () => ({
    fetchService: { fetchForTrackedTopics }
}));

const { createApp } = await import('../../src/app.js');

function api() {
    return request(createApp());
}

function authHeader() {
    const token = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

function adminAuthHeader() {
    const token = jwt.sign({ sub: 'admin-1', role: 'ADMIN' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('paper API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'paper-contract-test-secret';
        users.length = 0;
        papers.length = 0;
        summarize.mockClear();

        users.push({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: now,
            updatedAt: now
        });
        users.push({
            id: 'admin-1',
            username: 'admin',
            email: 'admin@example.com',
            passwordHash: 'hash',
            role: 'ADMIN',
            createdAt: now,
            updatedAt: now
        });
        fetchForTrackedTopics.mockClear();

        papers.push(
            {
                id: '2401.12345',
                title: 'AI Agents for Scientific Discovery',
                abstract: 'Original arXiv abstract text about agentic scientific discovery.',
                authors: ['Alice Nguyen', 'Bob Tran'],
                categories: ['cs.AI', 'cs.LG'],
                publishDate: new Date('2026-05-01T12:30:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.12345',
                pdfLink: 'https://arxiv.org/pdf/2401.12345',
                summary: null,
                createdAt: now,
                updatedAt: now,
                topics: [{ topicId: 'topic-1', topic: { id: 'topic-1', name: 'Machine Learning', users: [{ userId: 'user-1' }] } }],
                favoritedBy: []
            },
            {
                id: '2401.67890',
                title: 'Graph Neural Networks for Chemistry',
                abstract: 'A chemistry paper with a cached summary.',
                authors: ['Carol Pham'],
                categories: ['cs.LG'],
                publishDate: new Date('2026-04-01T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.67890',
                pdfLink: null,
                summary: 'Cached chemistry summary.',
                createdAt: now,
                updatedAt: now,
                topics: [{ topicId: 'topic-2', topic: { id: 'topic-2', name: 'Chemistry', users: [{ userId: 'other-user' }] } }],
                favoritedBy: [{ userId: 'user-1' }]
            }
        );
    });

    it('rejects paper endpoints without authentication', async () => {
        const response = await api().get('/api/papers');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('lists papers with pagination, filters, topics, and favorite state', async () => {
        const response = await api()
            .get('/api/papers?page=1&pageSize=10&keyword=agents&topicId=topic-1&category=cs.AI&author=Alice&publishedFrom=2026-01-01&publishedTo=2026-12-31')
            .set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ page: 1, pageSize: 10, totalItems: 1, totalPages: 1 });
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0]).toMatchObject({
            id: '2401.12345',
            title: 'AI Agents for Scientific Discovery',
            authors: ['Alice Nguyen', 'Bob Tran'],
            categories: ['cs.AI', 'cs.LG'],
            isFavorited: false,
            topics: [{ id: 'topic-1', name: 'Machine Learning' }]
        });
    });

    it('treats date-only paper search ranges as inclusive from that date to that date', async () => {
        const sameDay = await api()
            .get('/api/papers?page=1&pageSize=10&publishedFrom=2026-05-01&publishedTo=2026-05-01')
            .set('Authorization', authHeader());
        const previousDay = await api()
            .get('/api/papers?page=1&pageSize=10&publishedFrom=2026-04-30&publishedTo=2026-04-30')
            .set('Authorization', authHeader());

        expect(sameDay.status).toBe(200);
        expect(sameDay.body.items).toHaveLength(1);
        expect(sameDay.body.items[0]).toMatchObject({ id: '2401.12345' });
        expect(previousDay.status).toBe(200);
        expect(previousDay.body.items).toHaveLength(0);
    });

    it('returns paper detail by id with abstract and timestamps inside tracked-topic scope', async () => {
        const response = await api().get('/api/papers/2401.12345').set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body.paper).toMatchObject({
            id: '2401.12345',
            abstract: 'Original arXiv abstract text about agentic scientific discovery.',
            summary: null,
            isFavorited: false,
            topics: [{ id: 'topic-1', name: 'Machine Learning' }]
        });
        expect(response.body.paper.createdAt).toBe(now.toISOString());
    });

    it('hides paper details outside the authenticated user tracked-topic scope', async () => {
        const response = await api().get('/api/papers/2401.67890').set('Authorization', authHeader());

        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('generates a missing summary once and returns cached summaries afterwards', async () => {
        const generated = await api().post('/api/papers/2401.12345/summary').set('Authorization', authHeader());
        const cached = await api().post('/api/papers/2401.12345/summary').set('Authorization', authHeader());

        expect(generated.status).toBe(200);
        expect(generated.body).toMatchObject({ paperId: '2401.12345', cached: false });
        expect(cached.status).toBe(200);
        expect(cached.body).toEqual({ paperId: '2401.12345', summary: generated.body.summary, cached: true });
        expect(summarize).toHaveBeenCalledTimes(1);
    });

    it('returns not found for missing paper detail and summary requests', async () => {
        const detail = await api().get('/api/papers/missing-paper').set('Authorization', authHeader());
        const summary = await api().post('/api/papers/missing-paper/summary').set('Authorization', authHeader());

        expect(detail.status).toBe(404);
        expect(summary.status).toBe(404);
    });

    it('allows admins to trigger a tracked-topic fetch for local smoke testing', async () => {
        const response = await api().post('/api/papers/fetch?maxResults=2').set('Authorization', adminAuthHeader());

        expect(response.status).toBe(202);
        expect(response.body.results).toEqual([
            { topicId: 'topic-1', fetchedCount: 2, createdCount: 1, deduplicatedCount: 1 }
        ]);
        expect(fetchForTrackedTopics).toHaveBeenCalledWith(2);
    });

    it('rejects non-admin fetch trigger requests', async () => {
        const response = await api().post('/api/papers/fetch').set('Authorization', authHeader());

        expect(response.status).toBe(403);
        expect(fetchForTrackedTopics).not.toHaveBeenCalled();
    });
});