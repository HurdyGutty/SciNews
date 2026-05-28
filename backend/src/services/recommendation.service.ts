import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { NotFoundError } from './errors.js';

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
    candidateLimit?: number;
    userId?: string;
};

const STOP_WORDS = new Set(['for', 'and', 'the', 'with', 'from', 'into', 'over', 'under', 'using', 'models']);
const DEFAULT_RELATED_LIMIT = 5;
const DEFAULT_CANDIDATE_LIMIT = 500;
const MAX_CANDIDATE_LIMIT = 1000;

export class RecommendationService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async findRelatedPapers(paperId: string, options: RelatedPaperOptions = {}): Promise<RelatedPaper[]> {
        const source = await this.db.paper.findUnique({
            where: { id: paperId },
            include: { topics: { include: { topic: true } } }
        });

        if (!source) {
            throw new NotFoundError('Paper not found.');
        }

        const candidateLimit = Math.min(options.candidateLimit ?? DEFAULT_CANDIDATE_LIMIT, MAX_CANDIDATE_LIMIT);
        const subscribedTopicIds = options.userId ? await this.findSubscribedTopicIds(options.userId) : [];

        const candidates = await this.db.paper.findMany({
            include: { topics: { include: { topic: true } } },
            orderBy: { publishDate: 'desc' },
            take: candidateLimit
        });

        return candidates
            .filter((candidate) => candidate.id !== source.id)
            .filter((candidate) => subscribedTopicIds.length === 0 || hasAnyTopic(candidate, subscribedTopicIds))
            .map((candidate) => this.scoreCandidate(source, candidate))
            .filter((candidate) => candidate.score > 0)
            .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
            .slice(0, options.limit ?? DEFAULT_RELATED_LIMIT);
    }

    private async findSubscribedTopicIds(userId: string): Promise<string[]> {
        const subscriptions = await this.db.userTopic.findMany({
            where: { userId },
            select: { topicId: true }
        });

        return subscriptions.map((subscription) => subscription.topicId);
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

        const sourceAuthors = new Set(readStringArray(source.authors).map(normalizeAuthor));
        const sharedAuthors = readStringArray(candidate.authors).filter((author) => sourceAuthors.has(normalizeAuthor(author)));
        if (sharedAuthors.length > 0) {
            score += sharedAuthors.length * 5;
            reasons.add('shared_author');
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

function normalizeAuthor(author: string): string {
    return author.trim().toLowerCase();
}

function readStringArray(value: Prisma.JsonValue): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function hasAnyTopic(paper: PaperWithTopics, topicIds: string[]): boolean {
    const allowedTopicIds = new Set(topicIds);
    return paper.topics.some(({ topic }) => allowedTopicIds.has(topic.id));
}

export const recommendationService = new RecommendationService();