import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { NotFoundError } from './errors.js';

export type FavoriteToggleResult = {
    paperId: string;
    favorited: boolean;
};

export type FavoriteListQuery = {
    page: number;
    pageSize: number;
};

export type FavoriteListItem = {
    paperId: string;
    createdAt: string;
    paper: {
        id: string;
        title: string;
        authors: string[];
        publishDate: string;
        sourceLink: string;
        summary: string | null;
    };
};

export type PaginatedFavorites = {
    items: FavoriteListItem[];
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
};

function toStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export class FavoriteService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async favoritePaper(userId: string, paperId: string): Promise<FavoriteToggleResult> {
        await this.ensurePaperExists(paperId);

        await this.db.favorite.upsert({
            where: { userId_paperId: { userId, paperId } },
            create: { userId, paperId },
            update: {}
        });

        return { paperId, favorited: true };
    }

    async unfavoritePaper(userId: string, paperId: string): Promise<FavoriteToggleResult> {
        await this.ensurePaperExists(paperId);

        await this.db.favorite.deleteMany({ where: { userId, paperId } });

        return { paperId, favorited: false };
    }

    async listFavorites(userId: string, query: FavoriteListQuery): Promise<PaginatedFavorites> {
        const page = query.page;
        const pageSize = query.pageSize;

        const [favorites, totalItems] = await Promise.all([
            this.db.favorite.findMany({
                where: { userId },
                include: { paper: true },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * pageSize,
                take: pageSize
            }),
            this.db.favorite.count({ where: { userId } })
        ]);

        return {
            items: favorites.map((favorite) => ({
                paperId: favorite.paperId,
                createdAt: favorite.createdAt.toISOString(),
                paper: {
                    id: favorite.paper.id,
                    title: favorite.paper.title,
                    authors: toStringArray(favorite.paper.authors),
                    publishDate: favorite.paper.publishDate.toISOString(),
                    sourceLink: favorite.paper.sourceLink,
                    summary: favorite.paper.summary
                }
            })),
            page,
            pageSize,
            totalItems,
            totalPages: Math.ceil(totalItems / pageSize)
        };
    }

    private async ensurePaperExists(paperId: string): Promise<void> {
        const paper = await this.db.paper.findUnique({ where: { id: paperId } });

        if (!paper) {
            throw new NotFoundError('Paper not found.');
        }
    }
}

export const favoriteService = new FavoriteService();