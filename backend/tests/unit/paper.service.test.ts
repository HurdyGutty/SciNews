import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotFoundError } from '../../src/services/errors.js';
import { PaperService } from '../../src/services/paper.service.js';

const now = new Date('2026-05-27T00:00:00.000Z');

type MockPaper = Omit<ReturnType<typeof createPaper>, 'summary'> & { summary: string | null };

function createPaper(overrides: Partial<Record<string, unknown>> = {}) {
    return {
        id: '2401.12345',
        title: 'AI Agents for Science',
        abstract: 'Agentic systems for scientific discovery.',
        authors: ['Alice Nguyen'],
        categories: ['cs.AI'],
        publishDate: new Date('2026-05-01T00:00:00.000Z'),
        sourceLink: 'https://arxiv.org/abs/2401.12345',
        pdfLink: 'https://arxiv.org/pdf/2401.12345',
        summary: null,
        createdAt: now,
        updatedAt: now,
        topics: [{ topicId: 'topic-1', topic: { id: 'topic-1', name: 'AI', users: [{ userId: 'user-1' }] } }],
        favoritedBy: [] as Array<{ userId: string; paperId?: string; createdAt?: Date }>,
        ...overrides
    };
}

function matchesPaperWhere(paper: MockPaper, where: Record<string, unknown> = {}): boolean {
    if (Array.isArray(where.AND)) {
        return where.AND.every((filter) => matchesPaperWhere(paper, filter as Record<string, unknown>));
    }

    const id = typeof where.id === 'string' ? where.id : undefined;
    const topicFilter = (where.topics as { some?: { topicId?: string; topic?: { users?: { some?: { userId?: string } } } } } | undefined)?.some;
    const keyword = where.OR && Array.isArray(where.OR) ? String((where.OR[0] as { title?: { contains?: string } }).title?.contains ?? '').toLowerCase() : undefined;
    const category = (where.categories as { has?: string } | undefined)?.has;

    return (
        (!id || paper.id === id) &&
        (!topicFilter || paper.topics.some(({ topicId, topic }) =>
            (!topicFilter.topicId || topicId === topicFilter.topicId) &&
            (!topicFilter.topic?.users?.some?.userId || topic.users?.some((user: { userId: string }) => user.userId === topicFilter.topic?.users?.some?.userId))
        )) &&
        (!keyword || paper.title.toLowerCase().includes(keyword) || paper.abstract.toLowerCase().includes(keyword)) &&
        (!category || paper.categories.includes(category))
    );
}

function filterIncludedTopics(paper: MockPaper, include?: { topics?: { where?: { topic?: { users?: { some?: { userId?: string } } } } }; favoritedBy?: { where?: { userId?: string } } }) {
    const userId = include?.topics?.where?.topic?.users?.some?.userId;
    const favoriteUserId = include?.favoritedBy?.where?.userId;

    return {
        ...paper,
        topics: userId ? paper.topics.filter(({ topic }) => topic.users?.some((user: { userId: string }) => user.userId === userId)) : paper.topics,
        favoritedBy: favoriteUserId ? paper.favoritedBy.filter((favorite) => favorite.userId === favoriteUserId) : paper.favoritedBy
    };
}

function createMockDb() {
    const papers: MockPaper[] = [
        createPaper({ favoritedBy: [{ userId: 'user-1', paperId: '2401.12345', createdAt: now }] }),
        createPaper({
            id: '2401.67890',
            title: 'Robotics Planning',
            authors: ['Bob Tran'],
            categories: ['cs.RO'],
            topics: [{ topicId: 'topic-2', topic: { id: 'topic-2', name: 'Robotics', users: [{ userId: 'user-2' }] } }]
        })
    ];

    return {
        papers,
        db: {
            paper: {
                findMany: vi.fn(async ({ where = {}, include, skip = 0, take }: { where?: Record<string, unknown>; include?: Parameters<typeof filterIncludedTopics>[1]; skip?: number; take?: number } = {}) => {
                    const filtered = papers.filter((paper) => matchesPaperWhere(paper, where)).map((paper) => filterIncludedTopics(paper, include));
                    return typeof take === 'number' ? filtered.slice(skip, skip + take) : filtered;
                }),
                count: vi.fn(async ({ where = {} }: { where?: Record<string, unknown> } = {}) => papers.filter((paper) => matchesPaperWhere(paper, where)).length),
                findUnique: vi.fn(async ({ where }: { where: { id: string } }) => papers.find((paper) => paper.id === where.id) ?? null),
                findFirst: vi.fn(async ({ where = {}, include }: { where?: Record<string, unknown>; include?: Parameters<typeof filterIncludedTopics>[1] } = {}) => {
                    const paper = papers.find((item) => matchesPaperWhere(item, where));
                    return paper ? filterIncludedTopics(paper, include) : null;
                }),
                update: vi.fn(async ({ where, data }: { where: { id: string }; data: { summary?: string } }) => {
                    const paper = papers.find((item) => item.id === where.id)!;
                    Object.assign(paper, data, { updatedAt: now });
                    return paper;
                }),
                upsert: vi.fn(),
            },
            paperTopic: {
                upsert: vi.fn()
            }
        }
    };
}

describe('PaperService', () => {
    let mock: ReturnType<typeof createMockDb>;
    let summarize: ReturnType<typeof vi.fn>;
    let broadcast: ReturnType<typeof vi.fn>;
    let service: PaperService;

    beforeEach(() => {
        mock = createMockDb();
        summarize = vi.fn(async () => ({ summary: 'Generated summary.' }));
        broadcast = vi.fn();
        service = new PaperService(mock.db as never, { summarize } as never, { broadcast } as never);
    });

    it('lists papers with pagination metadata, favorite state, and author filtering', async () => {
        const result = await service.listPapers('user-1', {
            page: 1,
            pageSize: 10,
            author: 'Alice'
        });

        expect(result).toMatchObject({ page: 1, pageSize: 10, totalItems: 1, totalPages: 1 });
        expect(result.items).toHaveLength(1);
        expect(result.items[0]).toMatchObject({
            id: '2401.12345',
            authors: ['Alice Nguyen'],
            isFavorited: true,
            topics: [{ id: 'topic-1', name: 'AI' }]
        });
        expect(mock.db.paper.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: { publishDate: 'desc' } }));
    });

    it('uses database pagination and count when no author filter is present', async () => {
        const result = await service.listPapers('user-1', {
            page: 2,
            pageSize: 1
        });

        expect(result).toMatchObject({ page: 2, pageSize: 1, totalItems: 1, totalPages: 1 });
        expect(mock.db.paper.findMany).toHaveBeenCalledWith(expect.objectContaining({
            orderBy: { publishDate: 'desc' },
            skip: 1,
            take: 1
        }));
        expect(mock.db.paper.count).toHaveBeenCalledWith({ where: expect.objectContaining({ topics: expect.any(Object) }) });
    });

    it('returns paper details in the user tracked-topic scope and rejects inaccessible papers', async () => {
        const detail = await service.getPaperDetail('user-1', '2401.12345');

        expect(detail).toMatchObject({ id: '2401.12345', abstract: 'Agentic systems for scientific discovery.' });
        expect(detail.createdAt).toBe(now.toISOString());
        await expect(service.getPaperDetail('user-1', '2401.67890')).rejects.toBeInstanceOf(NotFoundError);
        await expect(service.getPaperDetail('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('returns cached summaries without invoking the provider', async () => {
        mock.papers[0].summary = 'Cached summary.';

        const result = await service.summarizePaper('2401.12345');

        expect(result).toEqual({ paperId: '2401.12345', summary: 'Cached summary.', cached: true });
        expect(summarize).not.toHaveBeenCalled();
        expect(broadcast).not.toHaveBeenCalled();
    });

    it('regenerates blank cached summaries', async () => {
        mock.papers[0].summary = '   ';

        const result = await service.summarizePaper('2401.12345');

        expect(result).toEqual({ paperId: '2401.12345', summary: 'Generated summary.', cached: false });
        expect(summarize).toHaveBeenCalledWith({ paperId: '2401.12345', abstract: 'Agentic systems for scientific discovery.' });
        expect(mock.db.paper.update).toHaveBeenCalledWith({ where: { id: '2401.12345' }, data: { summary: 'Generated summary.' } });
        expect(broadcast).toHaveBeenCalledWith('paper.summarized', { paperId: '2401.12345', summaryAvailable: true });
    });

    it('generates, stores, and emits missing summaries', async () => {
        const result = await service.summarizePaper('2401.12345');

        expect(result).toEqual({ paperId: '2401.12345', summary: 'Generated summary.', cached: false });
        expect(summarize).toHaveBeenCalledWith({ paperId: '2401.12345', abstract: 'Agentic systems for scientific discovery.' });
        expect(mock.db.paper.update).toHaveBeenCalledWith({ where: { id: '2401.12345' }, data: { summary: 'Generated summary.' } });
        expect(broadcast).toHaveBeenCalledWith('paper.summarized', { paperId: '2401.12345', summaryAvailable: true });
    });
});