import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnalyticsService } from '../../src/services/analytics.service.js';

type MockPaper = {
    id: string;
    title: string;
    abstract: string;
    authors: string[];
    categories: string[];
    publishDate: Date;
    sourceLink: string;
    summary: string | null;
    topics: Array<{ topic: { id: string; name: string } }>;
    favoritedBy: Array<{ userId: string }>;
};

const papers: MockPaper[] = [];
const subscriptions: Array<{ userId: string; topicId: string }> = [];

function createMockDb() {
    return {
        paper: {
            findMany: vi.fn(async () => papers)
        },
        userTopic: {
            findMany: vi.fn(async ({ where }: { where: { userId: string } }) => subscriptions.filter((subscription) => subscription.userId === where.userId))
        }
    };
}

describe('AnalyticsService', () => {
    beforeEach(() => {
        papers.length = 0;
        subscriptions.length = 0;
        papers.push(
            {
                id: 'paper-1',
                title: 'AI Agents for Science',
                abstract: 'Agent systems for scientific workflows.',
                authors: ['Alice'],
                categories: ['cs.AI'],
                publishDate: new Date('2026-05-20T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/paper-1',
                summary: 'Cached summary.',
                topics: [{ topic: { id: 'topic-ai', name: 'AI' } }],
                favoritedBy: [{ userId: 'user-1' }, { userId: 'user-2' }]
            },
            {
                id: 'paper-2',
                title: 'AI Planning',
                abstract: 'Planning systems.',
                authors: ['Bob'],
                categories: ['cs.AI'],
                publishDate: new Date('2026-05-10T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/paper-2',
                summary: null,
                topics: [{ topic: { id: 'topic-ai', name: 'AI' } }],
                favoritedBy: []
            },
            {
                id: 'paper-3',
                title: 'Bioinformatics Trends',
                abstract: 'Biology data systems.',
                authors: ['Carol'],
                categories: ['q-bio.QM'],
                publishDate: new Date('2026-04-01T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/paper-3',
                summary: null,
                topics: [{ topic: { id: 'topic-bio', name: 'Bioinformatics' } }],
                favoritedBy: [{ userId: 'user-1' }]
            }
        );
    });

    it('computes topic trends ordered by recent paper count', async () => {
        const service = new AnalyticsService(createMockDb() as never);

        const trends = await service.getTopicTrends({ since: new Date('2026-05-01T00:00:00.000Z') });

        expect(trends).toEqual([
            { topicId: 'topic-ai', topicName: 'AI', paperCount: 2 },
            { topicId: 'topic-bio', topicName: 'Bioinformatics', paperCount: 0 }
        ]);
    });

    it('scores must-read papers using recency, favorites, and summary availability', async () => {
        const service = new AnalyticsService(createMockDb() as never, () => new Date('2026-05-28T00:00:00.000Z'));

        const mustRead = await service.getMustReadPapers({ limit: 2 });

        expect(mustRead).toHaveLength(2);
        expect(mustRead[0]).toMatchObject({ paperId: 'paper-1', title: 'AI Agents for Science' });
        expect(mustRead[0].score).toBeGreaterThan(mustRead[1].score);
    });

    it('scopes analytics queries to authenticated user subscriptions when present', async () => {
        subscriptions.push({ userId: 'user-1', topicId: 'topic-ai' });
        const db = createMockDb();
        const service = new AnalyticsService(db as never, () => new Date('2026-05-28T00:00:00.000Z'));

        await service.getTopicTrends({ userId: 'user-1' });
        await service.getMustReadPapers({ userId: 'user-1' });

        expect(db.paper.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: {
                topics: {
                    some: {
                        topicId: { in: ['topic-ai'] }
                    }
                }
            }
        }));
    });
});