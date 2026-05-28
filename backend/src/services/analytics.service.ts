import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';

type PaperForAnalytics = Prisma.PaperGetPayload<{
    include: {
        topics: { include: { topic: true } };
        favoritedBy: true;
    };
}>;

export type TopicTrend = {
    topicId: string;
    topicName: string;
    paperCount: number;
};

export type MustReadPaper = {
    paperId: string;
    title: string;
    score: number;
};

export class AnalyticsService {
    constructor(
        private readonly db: PrismaDatabase = prisma,
        private readonly now: Date = new Date()
    ) { }

    async getTopicTrends(options: { since?: Date } = {}): Promise<TopicTrend[]> {
        const papers = await this.findPapers();
        const trends = new Map<string, TopicTrend>();

        for (const paper of papers) {
            for (const { topic } of paper.topics) {
                const current = trends.get(topic.id) ?? { topicId: topic.id, topicName: topic.name, paperCount: 0 };
                if (!options.since || paper.publishDate >= options.since) {
                    current.paperCount += 1;
                }
                trends.set(topic.id, current);
            }
        }

        return [...trends.values()].sort((left, right) => right.paperCount - left.paperCount || left.topicName.localeCompare(right.topicName));
    }

    async getMustReadPapers(options: { limit?: number } = {}): Promise<MustReadPaper[]> {
        const papers = await this.findPapers();

        return papers
            .map((paper) => ({
                paperId: paper.id,
                title: paper.title,
                score: this.scoreMustReadPaper(paper)
            }))
            .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
            .slice(0, options.limit ?? 10);
    }

    private findPapers(): Promise<PaperForAnalytics[]> {
        return this.db.paper.findMany({
            include: {
                topics: { include: { topic: true } },
                favoritedBy: true
            },
            orderBy: { publishDate: 'desc' }
        });
    }

    private scoreMustReadPaper(paper: PaperForAnalytics): number {
        const ageDays = Math.max(0, (this.now.getTime() - paper.publishDate.getTime()) / 86_400_000);
        const recencyScore = Math.max(0, 30 - ageDays);
        const favoriteScore = paper.favoritedBy.length * 5;
        const summaryScore = paper.summary ? 3 : 0;
        const topicScore = paper.topics.length;

        return Number((recencyScore + favoriteScore + summaryScore + topicScore).toFixed(2));
    }
}

export const analyticsService = new AnalyticsService();