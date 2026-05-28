import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';

type PaperWithTopics = Prisma.PaperGetPayload<{
    include: { topics: { include: { topic: true } } };
}>;

export type RelatedPaper = {
    paperId: string;
    title: string;
    score: number;
    reasons: string[];
};

export type RelatedPaperOptions = {
    limit?: number;
};

const STOP_WORDS = new Set(['for', 'and', 'the', 'with', 'from', 'into', 'over', 'under', 'using', 'models']);

export class RecommendationService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async findRelatedPapers(paperId: string, options: RelatedPaperOptions = {}): Promise<RelatedPaper[]> {
        const source = await this.db.paper.findUnique({
            where: { id: paperId },
            include: { topics: { include: { topic: true } } }
        });

        if (!source) {
            return [];
        }

        const candidates = await this.db.paper.findMany({
            include: { topics: { include: { topic: true } } },
            orderBy: { publishDate: 'desc' }
        });

        return candidates
            .filter((candidate) => candidate.id !== source.id)
            .map((candidate) => this.scoreCandidate(source, candidate))
            .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
            .slice(0, options.limit ?? 5);
    }

    private scoreCandidate(source: PaperWithTopics, candidate: PaperWithTopics): RelatedPaper {
        const reasons = new Set<string>();
        let score = 0;

        const sourceTopicIds = new Set(source.topics.map(({ topic }) => topic.id));
        const sharedTopics = candidate.topics.filter(({ topic }) => sourceTopicIds.has(topic.id));
        if (sharedTopics.length > 0) {
            score += sharedTopics.length * 4;
            reasons.add('shared_topic');
        }

        const sourceCategories = new Set(source.categories);
        const sharedCategories = candidate.categories.filter((category) => sourceCategories.has(category));
        if (sharedCategories.length > 0) {
            score += sharedCategories.length * 3;
            reasons.add('shared_category');
        }

        const titleOverlap = countTokenOverlap(source.title, candidate.title);
        if (titleOverlap > 0) {
            score += titleOverlap;
            reasons.add('shared_title_terms');
        }

        const abstractOverlap = countTokenOverlap(source.abstract, candidate.abstract);
        if (abstractOverlap > 0) {
            score += abstractOverlap * 0.5;
            reasons.add('shared_abstract_terms');
        }

        return {
            paperId: candidate.id,
            title: candidate.title,
            score,
            reasons: [...reasons]
        };
    }
}

function countTokenOverlap(left: string, right: string): number {
    const leftTokens = new Set(tokenize(left));
    return tokenize(right).filter((token) => leftTokens.has(token)).length;
}

function tokenize(value: string): string[] {
    return value
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

export const recommendationService = new RecommendationService();