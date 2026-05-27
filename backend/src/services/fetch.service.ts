import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { arxivService, type ArxivService } from './arxiv.service.js';
import { paperService, type PaperService } from './paper.service.js';

export type FetchTopicResult = {
    topicId: string;
    fetchedCount: number;
    createdCount: number;
    deduplicatedCount: number;
};

export class FetchService {
    constructor(
        private readonly db: PrismaDatabase = prisma,
        private readonly arxiv: ArxivService = arxivService,
        private readonly papers: PaperService = paperService
    ) { }

    async fetchForTrackedTopics(maxResults?: number): Promise<FetchTopicResult[]> {
        const topics = await this.db.topic.findMany({
            where: {
                users: {
                    some: {}
                }
            },
            orderBy: { name: 'asc' }
        });

        const results: FetchTopicResult[] = [];
        for (const topic of topics) {
            results.push(await this.fetchForTopic(topic.id, topic.name, maxResults));
        }

        return results;
    }

    async fetchForTopic(topicId: string, query: string, maxResults?: number): Promise<FetchTopicResult> {
        const fetchedPapers = await this.arxiv.search({ query, topicId, maxResults });
        let createdCount = 0;

        for (const paper of fetchedPapers) {
            const result = await this.papers.ingestPaper({ ...paper, topicId, query });
            if (result.created) {
                createdCount += 1;
            }
        }

        return {
            topicId,
            fetchedCount: fetchedPapers.length,
            createdCount,
            deduplicatedCount: fetchedPapers.length - createdCount
        };
    }
}

export const fetchService = new FetchService();