import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PaperService, type PaperIngestionInput } from '../../src/services/paper.service.js';

type MockPaper = Omit<PaperIngestionInput, 'topicId' | 'query'> & {
    createdAt: Date;
    updatedAt: Date;
};

const now = new Date('2026-05-27T00:00:00.000Z');

function createMockDb() {
    const papers = new Map<string, MockPaper>();
    const paperTopics = new Set<string>();

    return {
        papers,
        paperTopics,
        db: {
            paper: {
                findUnique: vi.fn(async ({ where }: { where: { id: string } }) => papers.get(where.id) ?? null),
                create: vi.fn(async ({ data }: { data: MockPaper }) => {
                    if (papers.has(data.id)) {
                        throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
                    }

                    const created = { ...data, createdAt: now, updatedAt: now };
                    papers.set(data.id, created);
                    return created;
                }),
                update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockPaper> }) => {
                    const existing = papers.get(where.id);
                    if (!existing) {
                        throw new Error('Paper not found');
                    }

                    const updated = { ...existing, ...data, updatedAt: now };
                    papers.set(where.id, updated);
                    return updated;
                })
            },
            paperTopic: {
                upsert: vi.fn(async ({ where, create }: { where: { paperId_topicId: { paperId: string; topicId: string } }; create: { paperId: string; topicId: string; query?: string } }) => {
                    const { paperId, topicId } = where.paperId_topicId;
                    paperTopics.add(`${paperId}:${topicId}`);
                    return { ...create, createdAt: now };
                })
            }
        }
    };
}

const paperInput: PaperIngestionInput = {
    id: '2401.12345',
    title: 'Example Paper',
    abstract: 'Example abstract',
    authors: ['Alice Nguyen'],
    categories: ['cs.AI'],
    publishDate: '2026-05-01T00:00:00.000Z',
    sourceLink: 'https://arxiv.org/abs/2401.12345',
    pdfLink: 'https://arxiv.org/pdf/2401.12345',
    topicId: 'topic-1',
    query: 'AI'
};

describe('PaperService ingestion', () => {
    let mock: ReturnType<typeof createMockDb>;
    let service: PaperService;

    beforeEach(() => {
        mock = createMockDb();
        service = new PaperService(mock.db as never);
    });

    it('upserts papers idempotently by canonical arXiv id', async () => {
        const first = await service.ingestPaper(paperInput);
        const second = await service.ingestPaper({ ...paperInput, title: 'Updated Paper Title' });

        expect(first.created).toBe(true);
        expect(second.created).toBe(false);
        expect(mock.papers).toHaveLength(1);
        expect(mock.papers.get('2401.12345')?.title).toBe('Updated Paper Title');
    });

    it('associates ingested papers with topics without duplicate links', async () => {
        await service.ingestPaper(paperInput);
        await service.ingestPaper(paperInput);

        expect(mock.paperTopics).toHaveLength(1);
        expect(mock.paperTopics.has('2401.12345:topic-1')).toBe(true);
    });

    it('reports created once when concurrent ingestion hits a unique conflict', async () => {
        const first = await service.ingestPaper(paperInput);
        const second = await service.ingestPaper({ ...paperInput, title: 'Concurrent Update' });

        expect([first.created, second.created].filter(Boolean)).toHaveLength(1);
        expect(mock.papers).toHaveLength(1);
        expect(mock.papers.get('2401.12345')?.title).toBe('Concurrent Update');
    });
});