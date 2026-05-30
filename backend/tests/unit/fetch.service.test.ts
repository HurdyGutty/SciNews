import { describe, expect, it, vi } from 'vitest';

import { FetchService } from '../../src/services/fetch.service.js';

const topics = [
    { id: 'topic-1', name: 'AI' },
    { id: 'topic-2', name: 'Robotics' }
];

function createService() {
    const db = {
        topic: {
            findMany: vi.fn(async () => topics)
        }
    };
    const arxiv = {
        search: vi.fn(async ({ topicId }: { topicId: string }) => {
            if (topicId === 'topic-1') {
                throw new Error('arXiv unavailable');
            }

            return [
                {
                    id: '2401.12345',
                    title: 'Robotics Paper',
                    abstract: 'Robotics abstract',
                    authors: ['Alice Nguyen'],
                    categories: ['cs.RO'],
                    publishDate: '2026-05-01T00:00:00.000Z',
                    sourceLink: 'https://arxiv.org/abs/2401.12345',
                    pdfLink: 'https://arxiv.org/pdf/2401.12345'
                }
            ];
        })
    };
    const papers = {
        ingestPaper: vi.fn(async () => ({ paperId: '2401.12345', created: true }))
    };
    const events = { broadcast: vi.fn() };

    return {
        service: new FetchService(db as never, arxiv as never, papers as never, events as never),
        arxiv,
        papers,
        events
    };
}

describe('FetchService', () => {
    it('continues fetching later tracked topics when one topic fails', async () => {
        const { service, arxiv, papers, events } = createService();

        const results = await service.fetchForTrackedTopics(1);

        expect(results).toEqual([
            { topicId: 'topic-1', status: 'failed', code: 'UPSTREAM_ERROR', message: 'arXiv unavailable' },
            { topicId: 'topic-2', status: 'completed', fetchedCount: 1, createdCount: 1, deduplicatedCount: 0 }
        ]);
        expect(arxiv.search).toHaveBeenCalledTimes(2);
        expect(papers.ingestPaper).toHaveBeenCalledTimes(1);
        expect(events.broadcast).toHaveBeenCalledWith('fetch.failed', {
            topicId: 'topic-1',
            code: 'UPSTREAM_ERROR',
            message: 'arXiv unavailable'
        });
        expect(events.broadcast).toHaveBeenCalledWith('fetch.completed', {
            topicId: 'topic-2',
            status: 'completed',
            fetchedCount: 1,
            createdCount: 1,
            deduplicatedCount: 0
        });
    });
});