import { describe, expect, it, vi } from 'vitest';

import { SimilarityService } from '../../src/services/similarity.service.js';

const subscriptions: Array<{ userId: string; topicId: string }> = [];

function createMockDb(findMany: ReturnType<typeof vi.fn>) {
    return {
        paper: { findMany },
        userTopic: {
            findMany: vi.fn(async ({ where }: { where: { userId: string } }) => subscriptions.filter((subscription) => subscription.userId === where.userId))
        }
    };
}

describe('SimilarityService', () => {
    it('loads stored papers and returns duplicate candidates above the threshold', async () => {
        subscriptions.length = 0;
        const findMany = vi.fn(async () => [
            {
                id: 'paper-1',
                title: 'Graph Neural Networks for Molecules',
                abstract: 'Graph learning over molecule structures.',
                categories: ['cs.LG']
            },
            {
                id: 'paper-2',
                title: 'Graph Neural Networks for Molecular Data',
                abstract: 'Graph learning over molecular structures.',
                categories: ['cs.LG']
            },
            {
                id: 'paper-3',
                title: 'Robotics Motion Planning',
                abstract: 'Planning safe robot trajectories.',
                categories: ['cs.RO']
            }
        ]);
        const service = new SimilarityService(createMockDb(findMany) as never);

        const candidates = await service.findStoredDuplicateCandidates(0.3);

        expect(findMany).toHaveBeenCalledWith({
            select: {
                id: true,
                title: true,
                abstract: true,
                categories: true,
                topics: {
                    select: { topicId: true }
                }
            },
            orderBy: { publishDate: 'desc' },
            take: 500
        });
        expect(candidates).toHaveLength(1);
        expect(candidates[0]).toMatchObject({
            leftPaperId: 'paper-1',
            rightPaperId: 'paper-2',
            reasons: expect.arrayContaining(['shared_category'])
        });
        expect(candidates[0].score).toBeGreaterThanOrEqual(0.3);
    });

    it('scopes stored duplicate scans to authenticated user subscriptions when present', async () => {
        subscriptions.length = 0;
        subscriptions.push({ userId: 'user-1', topicId: 'topic-ml' });
        const findMany = vi.fn(async () => []);
        const service = new SimilarityService(createMockDb(findMany) as never);

        await service.findStoredDuplicateCandidates(0.3, 500, 'user-1');

        expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: {
                topics: {
                    some: {
                        topicId: { in: ['topic-ml'] }
                    }
                }
            }
        }));
    });
});