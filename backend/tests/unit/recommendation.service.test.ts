import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RecommendationService } from '../../src/services/recommendation.service.js';
import { NotFoundError } from '../../src/services/errors.js';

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
const subscriptions: Array<{ userId: string; topicId: string }> = [];

function createMockDb() {
    return {
        paper: {
            findUnique: vi.fn(async ({ where }: { where: { id: string } }) => papers.find((paper) => paper.id === where.id) ?? null),
            findMany: vi.fn(async () => papers)
        },
        userTopic: {
            findMany: vi.fn(async ({ where }: { where: { userId: string } }) => subscriptions.filter((subscription) => subscription.userId === where.userId))
        }
    };
}

describe('RecommendationService', () => {
    beforeEach(() => {
        papers.length = 0;
        subscriptions.length = 0;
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
            },
            {
                id: '2401.00004',
                title: 'Quantum Hardware Calibration',
                abstract: 'Qubit control and device calibration.',
                authors: ['Alice'],
                categories: ['quant-ph'],
                publishDate: new Date('2026-05-04T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/2401.00004',
                summary: null,
                topics: [{ topic: { id: 'topic-quantum', name: 'Quantum Computing' } }]
            }
        );
    });

    it('returns related papers ranked by shared topics, categories, and title terms', async () => {
        const db = createMockDb();
        const service = new RecommendationService(db as never);

        const related = await service.findRelatedPapers('2401.00001', { limit: 2 });

        expect(related).toHaveLength(2);
        expect(related[0]).toMatchObject({ paperId: '2401.00002' });
        expect(related[0].score).toBeGreaterThan(related[1].score);
        expect(related[0].reasons).toContain('shared_topic');
        expect(related[0].reasons).toContain('shared_category');
        expect(db.paper.findMany).toHaveBeenCalledWith({
            include: { topics: { include: { topic: true } } },
            orderBy: { publishDate: 'desc' },
            take: 500
        });
    });

    it('uses shared authors as a recommendation signal', async () => {
        const service = new RecommendationService(createMockDb() as never);

        const related = await service.findRelatedPapers('2401.00001', { limit: 3 });

        expect(related).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    paperId: '2401.00004',
                    reasons: expect.arrayContaining(['shared_author'])
                })
            ])
        );
    });

    it('filters related candidates to the authenticated user subscribed topics when subscriptions exist', async () => {
        subscriptions.push({ userId: 'user-1', topicId: 'topic-quantum' });
        const service = new RecommendationService(createMockDb() as never);

        const related = await service.findRelatedPapers('2401.00001', { limit: 5, userId: 'user-1' });

        expect(related).toEqual([
            expect.objectContaining({ paperId: '2401.00004' })
        ]);
    });

    it('throws not found when the source paper does not exist', async () => {
        const service = new RecommendationService(createMockDb() as never);

        await expect(service.findRelatedPapers('missing-paper')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('filters out unrelated zero-score candidates', async () => {
        papers.length = 0;
        papers.push(
            {
                id: 'paper-source',
                title: 'Marine Ecology Survey',
                abstract: 'Coral reef biodiversity observations.',
                authors: ['Dana'],
                categories: ['q-bio.PE'],
                publishDate: new Date('2026-05-01T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/paper-source',
                summary: null,
                topics: [{ topic: { id: 'topic-ecology', name: 'Ecology' } }]
            },
            {
                id: 'paper-candidate',
                title: 'Compiler Optimization Passes',
                abstract: 'Static analysis transformations for bytecode.',
                authors: ['Evan'],
                categories: ['cs.PL'],
                publishDate: new Date('2026-05-02T00:00:00.000Z'),
                sourceLink: 'https://arxiv.org/abs/paper-candidate',
                summary: null,
                topics: [{ topic: { id: 'topic-programming', name: 'Programming Languages' } }]
            }
        );
        const service = new RecommendationService(createMockDb() as never);

        const related = await service.findRelatedPapers('paper-source', { limit: 5 });

        expect(related).toEqual([]);
    });
});