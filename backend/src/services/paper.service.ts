import type { Prisma } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { canonicalizeArxivId, type ArxivPaperMetadata } from './arxiv.service.js';

export type PaperIngestionInput = ArxivPaperMetadata & {
    topicId: string;
    query?: string;
};

export type PaperIngestionResult = {
    paperId: string;
    created: boolean;
};

export class PaperService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async ingestPaper(input: PaperIngestionInput): Promise<PaperIngestionResult> {
        const paperId = canonicalizeArxivId(input.id);
        const existingPaper = await this.db.paper.findUnique({ where: { id: paperId } });
        const created = !existingPaper;

        await this.db.paper.upsert({
            where: { id: paperId },
            create: {
                id: paperId,
                title: input.title,
                abstract: input.abstract,
                authors: input.authors as Prisma.InputJsonValue,
                categories: input.categories,
                publishDate: new Date(input.publishDate),
                sourceLink: input.sourceLink,
                pdfLink: input.pdfLink
            },
            update: {
                title: input.title,
                abstract: input.abstract,
                authors: input.authors as Prisma.InputJsonValue,
                categories: input.categories,
                publishDate: new Date(input.publishDate),
                sourceLink: input.sourceLink,
                pdfLink: input.pdfLink
            }
        });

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

        return { paperId, created };
    }
}

export const paperService = new PaperService();