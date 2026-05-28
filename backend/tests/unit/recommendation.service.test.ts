import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RecommendationService } from '../../src/services/recommendation.service.js';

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
};

const papers: MockPaper[] = [];

function createMockDb() {
    return {
        paper: {
            findUnique: vi.fn(async ({ where }: { where: { id: string } }) => papers.find((paper) => paper.id === where.id) ?? null),
            findMany: vi.fn(async () => papers)
        }
    };
}

describe('RecommendationService', () => {
    beforeEach(() => {
        papers.length = 0;
        papers.push(
            {
                id: '2401.00001',
                title: 'Graph Neural Networks for Drug Discovery',
                abstract: 'Graph models for molecules and chemistry.',
                authors: ['Alice'],
                categories: ['cs.LG', 'q-bio.QM'],
                publishDate: new Date('2026-05-01T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.00001',
                summary: null,
                topics: [{ topic: { id: 'topic-chem', name: 'Chemistry' } }]
            },
            {
                id: '2401.00002',
                title: 'Molecular Graph Learning',
                abstract: 'Learning over molecular graphs for chemistry tasks.',
                authors: ['Bob'],
                categories: ['cs.LG'],
                publishDate: new Date('2026-05-02T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.00002',
                summary: null,
                topics: [{ topic: { id: 'topic-chem', name: 'Chemistry' } }]
            },
            {
                id: '2401.00003',
                title: 'Robotics Planning Systems',
                abstract: 'Robot planning and control.',
                authors: ['Carol'],
                categories: ['cs.RO'],
                publishDate: new Date('2026-05-03T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.00003',
                summary: null,
                topics: [{ topic: { id: 'topic-robotics', name: 'Robotics' } }]
            }
        );
    });

    it('returns related papers ranked by shared topics, categories, and title terms', async () => {
        const service = new RecommendationService(createMockDb() as never);

        const related = await service.findRelatedPapers('2401.00001', { limit: 2 });

        expect(related).toHaveLength(2);
        expect(related[0]).toMatchObject({ paperId: '2401.00002' });
        expect(related[0].score).toBeGreaterThan(related[1].score);
        expect(related[0].reasons).toContain('shared_topic');
        expect(related[0].reasons).toContain('shared_category');
    });

    it('returns an empty list when the source paper does not exist', async () => {
        const service = new RecommendationService(createMockDb() as never);

        await expect(service.findRelatedPapers('missing-paper')).resolves.toEqual([]);
    });
});