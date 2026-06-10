import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { arxivService, type ArxivService } from './arxiv.service.js';
import { paperService, type PaperService } from './paper.service.js';
import { sseService, type SseService } from './sse.service.js';

const trackedTopicSelect = {
    id: true,
    name: true,
    query: true,
    categories: {
        select: { categoryCode: true },
        orderBy: { categoryCode: 'asc' }
    }
} satisfies Prisma.TopicSelect;

type TrackedTopic = Prisma.TopicGetPayload<{ select: typeof trackedTopicSelect }>;

export type FetchTopicResult = {
    topicId: string;
    status: 'completed';
    fetchedCount: number;
    createdCount: number;
    deduplicatedCount: number;
};

export type FetchTopicFailure = {
    topicId: string;
    status: 'failed';
    code: 'UPSTREAM_ERROR';
    message: string;
};

export type FetchTrackedTopicResult = FetchTopicResult | FetchTopicFailure;

export class FetchService {
    constructor(
        private readonly db: PrismaDatabase = prisma,
        private readonly arxiv: ArxivService = arxivService,
        private readonly papers: PaperService = paperService,
        private readonly events: SseService = sseService
    ) { }

    async fetchForTrackedTopics(maxResults?: number): Promise<FetchTrackedTopicResult[]> {
        const topics: TrackedTopic[] = await this.db.topic.findMany({
            where: {
                users: {
                    some: {}
                }
            },
            select: trackedTopicSelect,
            orderBy: { name: 'asc' }
        });

        const results: FetchTrackedTopicResult[] = [];
        for (const topic of topics) {
            try {
                results.push(await this.fetchForTopic(topic.id, buildArxivTopicQuery(topic.query, topic.categories.map((category) => category.categoryCode)), maxResults));
            } catch (error) {
                results.push(this.toFetchFailure(topic.id, error));
            }
        }

        return results;
    }

    async fetchForTopic(topicId: string, query: string, maxResults?: number): Promise<FetchTopicResult> {
        try {
            const fetchedPapers = await this.arxiv.search({ query, topicId, maxResults });
            let createdCount = 0;

            for (const paper of fetchedPapers) {
                const result = await this.papers.ingestPaper({ ...paper, topicId, query });
                if (result.created) {
                    createdCount += 1;
                }
            }

            const result = {
                topicId,
                status: 'completed' as const,
                fetchedCount: fetchedPapers.length,
                createdCount,
                deduplicatedCount: fetchedPapers.length - createdCount
            };

            this.events.broadcast('fetch.completed', {
                topicId: result.topicId,
                fetchedCount: result.fetchedCount,
                createdCount: result.createdCount,
                deduplicatedCount: result.deduplicatedCount
            });

            return result;
        } catch (error) {
            this.events.broadcast('fetch.failed', {
                topicId,
                code: 'UPSTREAM_ERROR',
                message: error instanceof Error ? error.message : 'Unable to fetch papers from arXiv.'
            });

            throw error;
        }
    }

    private toFetchFailure(topicId: string, error: unknown): FetchTopicFailure {
        return {
            topicId,
            status: 'failed',
            code: 'UPSTREAM_ERROR',
            message: error instanceof Error ? error.message : 'Unable to fetch papers from arXiv.'
        };
    }
}

export function buildArxivTopicQuery(query: string, categoryCodes: string[] = []): string {
    const normalizedQuery = query.trim().replace(/\s+/g, ' ');
    const uniqueCategoryCodes = [...new Set(categoryCodes.map((code) => code.trim()).filter(Boolean))];
    const textQuery = `"${escapeArxivPhrase(normalizedQuery)}"`;

    if (uniqueCategoryCodes.length === 0) {
        return textQuery;
    }

    return `${textQuery} AND (${uniqueCategoryCodes.map((categoryCode) => `cat:${categoryCode}`).join(' OR ')})`;
}

function escapeArxivPhrase(value: string): string {
    return value.replace(/"/g, '\\"');
}

export const fetchService = new FetchService();