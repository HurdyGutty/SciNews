import { prisma, type PrismaDatabase } from '../models/prisma.js';

export type SimilarityCandidate = {
    leftPaperId: string;
    rightPaperId: string;
    score: number;
    reasons: string[];
};

export type SimilarityPaperInput = {
    id: string;
    title: string;
    abstract?: string;
    categories?: string[];
};

type StoredSimilarityPaper = SimilarityPaperInput & {
    topics?: Array<{ topicId: string }>;
};

const STOP_WORDS = new Set(['for', 'and', 'the', 'with', 'from', 'into', 'over', 'under', 'using']);
const DEFAULT_DUPLICATE_SCAN_LIMIT = 500;
const MAX_DUPLICATE_SCAN_LIMIT = 1000;

export class SimilarityService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async findStoredDuplicateCandidates(threshold = 0.6, scanLimit = DEFAULT_DUPLICATE_SCAN_LIMIT, userId?: string): Promise<SimilarityCandidate[]> {
        const take = Math.min(scanLimit, MAX_DUPLICATE_SCAN_LIMIT);
        const subscribedTopicIds = userId ? await this.findSubscribedTopicIds(userId) : [];
        const papers = await this.db.paper.findMany({
            ...(subscribedTopicIds.length === 0
                ? {}
                : {
                    where: {
                        topics: {
                            some: {
                                topicId: { in: subscribedTopicIds }
                            }
                        }
                    }
                }),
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
            take
        });

        return this.findDuplicateCandidates(papers, threshold);
    }

    private async findSubscribedTopicIds(userId: string): Promise<string[]> {
        const subscriptions = await this.db.userTopic.findMany({
            where: { userId },
            select: { topicId: true }
        });

        return subscriptions.map((subscription) => subscription.topicId);
    }

    findDuplicateCandidates(papers: StoredSimilarityPaper[], threshold = 0.6): SimilarityCandidate[] {
        const candidates: SimilarityCandidate[] = [];

        for (let leftIndex = 0; leftIndex < papers.length; leftIndex += 1) {
            for (let rightIndex = leftIndex + 1; rightIndex < papers.length; rightIndex += 1) {
                const candidate = this.comparePapers(papers[leftIndex], papers[rightIndex]);
                if (candidate.score >= threshold) {
                    candidates.push(candidate);
                }
            }
        }

        return candidates.sort((left, right) => right.score - left.score);
    }

    comparePapers(left: SimilarityPaperInput, right: SimilarityPaperInput): SimilarityCandidate {
        const titleScore = jaccard(tokenize(left.title), tokenize(right.title));
        const abstractScore = jaccard(tokenize(left.abstract ?? ''), tokenize(right.abstract ?? ''));
        const categoryScore = jaccard(left.categories ?? [], right.categories ?? []);
        const score = Number((titleScore * 0.6 + abstractScore * 0.25 + categoryScore * 0.15).toFixed(2));
        const reasons: string[] = [];

        if (titleScore >= 0.5) reasons.push('similar_title');
        if (abstractScore >= 0.5) reasons.push('similar_abstract');
        if (categoryScore > 0) reasons.push('shared_category');

        return { leftPaperId: left.id, rightPaperId: right.id, score, reasons };
    }
}

function tokenize(value: string): string[] {
    return value
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function jaccard(left: string[], right: string[]): number {
    const leftSet = new Set(left);
    const rightSet = new Set(right);
    const union = new Set([...leftSet, ...rightSet]);

    if (union.size === 0) {
        return 0;
    }

    let intersection = 0;
    for (const item of leftSet) {
        if (rightSet.has(item)) {
            intersection += 1;
        }
    }

    return intersection / union.size;
}

export const similarityService = new SimilarityService();