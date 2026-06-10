import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import type { PaperListQuery } from '../validators/paper.schema.js';
import { canonicalizeArxivId, type ArxivPaperMetadata } from './arxiv.service.js';
import { NotFoundError, ServiceError } from './errors.js';
import { summarizationService, type SummarizationProvider } from './summarization.service.js';
import { sseService, type SseService } from './sse.service.js';

export type PaperIngestionInput = ArxivPaperMetadata & {
    topicId: string;
    query?: string;
};

export type PaperIngestionResult = {
    paperId: string;
    created: boolean;
};

type PaperWithRelations = Prisma.PaperGetPayload<{
    include: {
        topics: { include: { topic: true } };
        favoritedBy: true;
    };
}>;

export type PaperDto = {
    id: string;
    title: string;
    abstract?: string;
    authors: string[];
    categories: string[];
    publishDate: string;
    sourceLink: string;
    pdfLink: string | null;
    summary: string | null;
    isFavorited: boolean;
    topics: Array<{ id: string; name: string }>;
    createdAt?: string;
    updatedAt?: string;
};

export type PaginatedPapers = {
    items: PaperDto[];
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
};

export type PaperSummaryResult = {
    paperId: string;
    summary: string;
    cached: boolean;
};

function toStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function buildPaperWhere(userId: string, query: PaperListQuery): Prisma.PaperWhereInput {
    const filters: Prisma.PaperWhereInput[] = [buildTrackedTopicScope(userId, query.topicId)];

    if (query.keyword) {
        filters.push({
            OR: [
                { title: { contains: query.keyword, mode: 'insensitive' } },
                { abstract: { contains: query.keyword, mode: 'insensitive' } }
            ]
        });
    }

    if (query.category) {
        filters.push({ categories: { has: query.category } });
    }

    if (query.publishedFrom || query.publishedTo) {
        filters.push({
            publishDate: {
                ...(query.publishedFrom ? { gte: query.publishedFrom } : {}),
                ...(query.publishedTo ? { lte: query.publishedTo } : {})
            }
        });
    }

    return filters.length === 1 ? filters[0] : { AND: filters };
}

function buildTrackedTopicScope(userId: string, topicId?: string): Prisma.PaperWhereInput {
    return {
        topics: {
            some: {
                ...(topicId ? { topicId } : {}),
                topic: {
                    users: {
                        some: { userId }
                    }
                }
            }
        }
    };
}

function buildPaperInclude(userId: string) {
    return {
        topics: {
            where: {
                topic: {
                    users: {
                        some: { userId }
                    }
                }
            },
            include: { topic: true }
        },
        favoritedBy: { where: { userId } }
    };
}

export class PaperService {
    constructor(
        private readonly db: PrismaDatabase = prisma,
        private readonly summarizer: SummarizationProvider = summarizationService,
        private readonly events: SseService = sseService
    ) { }

    async ingestPaper(input: PaperIngestionInput): Promise<PaperIngestionResult> {
        const paperId = canonicalizeArxivId(input.id);
        const paperData = this.toPaperPersistenceData(paperId, input);
        const created = await this.createOrUpdatePaper(paperId, paperData);

        await this.db.paperTopic.upsert({
            where: { paperId_topicId: { paperId, topicId: input.topicId } },
            create: {
                paperId,
                topicId: input.topicId,
                query: input.query
            },
            update: {
                query: input.query
            }
        });

        if (created) {
            this.events.broadcast('paper.created', { paperId, title: input.title, topicIds: [input.topicId] });
        }

        return { paperId, created };
    }

    private async createOrUpdatePaper(
        paperId: string,
        data: Prisma.PaperUncheckedCreateInput
    ): Promise<boolean> {
        try {
            await this.db.paper.create({ data });
            return true;
        } catch (error) {
            if (!this.isUniqueConstraintError(error)) {
                throw error;
            }

            await this.db.paper.update({ where: { id: paperId }, data: this.toPaperUpdateData(data) });
            return false;
        }
    }

    private toPaperPersistenceData(paperId: string, input: PaperIngestionInput): Prisma.PaperUncheckedCreateInput {
        return {
            id: paperId,
            title: input.title,
            abstract: input.abstract,
            authors: input.authors as Prisma.InputJsonValue,
            categories: input.categories,
            publishDate: new Date(input.publishDate),
            sourceLink: input.sourceLink,
            pdfLink: input.pdfLink
        };
    }

    private toPaperUpdateData(data: Prisma.PaperUncheckedCreateInput): Prisma.PaperUncheckedUpdateInput {
        const { id: _id, ...updateData } = data;
        return updateData;
    }

    private isUniqueConstraintError(error: unknown): boolean {
        return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
    }

    async listPapers(userId: string, query: PaperListQuery): Promise<PaginatedPapers> {
        const page = query.page;
        const pageSize = query.pageSize;
        const where = buildPaperWhere(userId, query);
        const include = buildPaperInclude(userId);

        if (query.author) {
            const papers = await this.db.paper.findMany({
                where,
                include,
                orderBy: { publishDate: 'desc' }
            });
            const filteredPapers = papers.filter((paper) => this.matchesAuthorFilter(paper, query.author));
            const totalItems = filteredPapers.length;
            const items = filteredPapers
                .slice((page - 1) * pageSize, page * pageSize)
                .map((paper) => this.toPaperDto(paper, { includeTimestamps: false }));

            return {
                items,
                page,
                pageSize,
                totalItems,
                totalPages: Math.ceil(totalItems / pageSize)
            };
        }

        const [papers, totalItems] = await Promise.all([
            this.db.paper.findMany({
                where,
                include,
                orderBy: { publishDate: 'desc' },
                skip: (page - 1) * pageSize,
                take: pageSize
            }),
            this.db.paper.count({ where })
        ]);

        return {
            items: papers.map((paper) => this.toPaperDto(paper, { includeTimestamps: false })),
            page,
            pageSize,
            totalItems,
            totalPages: Math.ceil(totalItems / pageSize)
        };
    }

    async getPaperDetail(userId: string, paperId: string): Promise<PaperDto> {
        const paper = await this.findPaperWithRelations(userId, paperId);
        return this.toPaperDto(paper, { includeTimestamps: true, includeAbstract: true });
    }

    async summarizePaper(paperId: string): Promise<PaperSummaryResult> {
        const paper = await this.db.paper.findUnique({ where: { id: paperId } });

        if (!paper) {
            throw new NotFoundError('Paper not found.');
        }

        if (this.hasValidSummary(paper.summary)) {
            return { paperId: paper.id, summary: paper.summary, cached: true };
        }

        try {
            const result = await this.summarizer.summarize({ paperId: paper.id, abstract: paper.abstract });
            const updated = await this.db.paper.update({ where: { id: paper.id }, data: { summary: result.summary } });

            this.events.broadcast('paper.summarized', { paperId: updated.id, summaryAvailable: true });

            return { paperId: updated.id, summary: updated.summary ?? result.summary, cached: false };
        } catch (error) {
            if (error instanceof ServiceError) {
                throw error;
            }

            throw new ServiceError('UPSTREAM_ERROR', 'Unable to generate paper summary.');
        }
    }

    private async findPaperWithRelations(userId: string, paperId: string): Promise<PaperWithRelations> {
        const paper = await this.db.paper.findFirst({
            where: {
                id: paperId,
                ...buildTrackedTopicScope(userId)
            },
            include: buildPaperInclude(userId)
        });

        if (!paper) {
            throw new NotFoundError('Paper not found.');
        }

        return paper;
    }

    private matchesAuthorFilter(paper: PaperWithRelations, author?: string): boolean {
        if (!author) {
            return true;
        }

        const normalizedAuthor = author.toLowerCase();
        return toStringArray(paper.authors).some((item) => item.toLowerCase().includes(normalizedAuthor));
    }

    private hasValidSummary(summary: string | null): summary is string {
        return typeof summary === 'string' && summary.trim().length > 0;
    }

    private toPaperDto(
        paper: PaperWithRelations,
        options: { includeTimestamps?: boolean; includeAbstract?: boolean } = {}
    ): PaperDto {
        return {
            id: paper.id,
            title: paper.title,
            ...(options.includeAbstract ? { abstract: paper.abstract } : {}),
            authors: toStringArray(paper.authors),
            categories: paper.categories,
            publishDate: paper.publishDate.toISOString(),
            sourceLink: paper.sourceLink,
            pdfLink: paper.pdfLink,
            summary: paper.summary,
            isFavorited: paper.favoritedBy.length > 0,
            topics: paper.topics.map(({ topic }) => ({ id: topic.id, name: topic.name })),
            ...(options.includeTimestamps
                ? {
                    createdAt: paper.createdAt.toISOString(),
                    updatedAt: paper.updatedAt.toISOString()
                }
                : {})
        };
    }
}

export const paperService = new PaperService();