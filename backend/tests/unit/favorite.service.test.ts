import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotFoundError } from '../../src/services/errors.js';
import { FavoriteService } from '../../src/services/favorite.service.js';

const now = new Date('2026-05-27T00:00:00.000Z');

function createMockDb() {
    const papers = [
        {
            id: '2401.12345',
            title: 'Example Paper',
            authors: ['Alice Nguyen'],
            publishDate: new Date('2026-05-01T00:00:00.000Z'),
            sourceLink: 'https://arxiv.org/abs/2401.12345',
            summary: 'Cached summary.'
        }
    ];
    const favorites = new Set<string>();

    return {
        papers,
        favorites,
        db: {
            paper: {
                findUnique: vi.fn(async ({ where }: { where: { id: string } }) => papers.find((paper) => paper.id === where.id) ?? null)
            },
            favorite: {
                upsert: vi.fn(async ({ where, create }: { where: { userId_paperId: { userId: string; paperId: string } }; create: { userId: string; paperId: string } }) => {
                    const { userId, paperId } = where.userId_paperId;
                    favorites.add(`${userId}:${paperId}`);
                    return { ...create, createdAt: now };
                }),
                deleteMany: vi.fn(async ({ where }: { where: { userId: string; paperId: string } }) => {
                    const deleted = favorites.delete(`${where.userId}:${where.paperId}`);
                    return { count: deleted ? 1 : 0 };
                }),
                findMany: vi.fn(async ({ where, skip = 0, take = 20 }: { where: { userId: string }; skip?: number; take?: number }) =>
                    [...favorites]
                        .filter((key) => key.startsWith(`${where.userId}:`))
                        .map((key) => key.split(':')[1])
                        .map((paperId) => ({
                            userId: where.userId,
                            paperId,
                            createdAt: now,
                            paper: papers.find((paper) => paper.id === paperId)!
                        }))
                        .slice(skip, skip + take)
                ),
                count: vi.fn(async ({ where }: { where: { userId: string } }) => [...favorites].filter((key) => key.startsWith(`${where.userId}:`)).length)
            }
        }
    };
}

describe('FavoriteService', () => {
    let mock: ReturnType<typeof createMockDb>;
    let service: FavoriteService;

    beforeEach(() => {
        mock = createMockDb();
        service = new FavoriteService(mock.db as never);
    });

    it('favorites papers idempotently', async () => {
        const first = await service.favoritePaper('user-1', '2401.12345');
        const second = await service.favoritePaper('user-1', '2401.12345');

        expect(first).toEqual({ paperId: '2401.12345', favorited: true });
        expect(second).toEqual({ paperId: '2401.12345', favorited: true });
        expect(mock.favorites.size).toBe(1);
    });

    it('unfavorites safely without affecting other users', async () => {
        await service.favoritePaper('user-1', '2401.12345');
        await service.favoritePaper('user-2', '2401.12345');

        const result = await service.unfavoritePaper('user-1', '2401.12345');
        const duplicate = await service.unfavoritePaper('user-1', '2401.12345');

        expect(result).toEqual({ paperId: '2401.12345', favorited: false });
        expect(duplicate).toEqual({ paperId: '2401.12345', favorited: false });
        expect(mock.favorites.has('user-1:2401.12345')).toBe(false);
        expect(mock.favorites.has('user-2:2401.12345')).toBe(true);
    });

    it('lists favorites for one user with pagination metadata', async () => {
        await service.favoritePaper('user-1', '2401.12345');
        await service.favoritePaper('user-2', '2401.12345');

        const result = await service.listFavorites('user-1', { page: 1, pageSize: 20 });

        expect(result).toMatchObject({ page: 1, pageSize: 20, totalItems: 1, totalPages: 1 });
        expect(result.items).toHaveLength(1);
        expect(result.items[0]).toMatchObject({
            paperId: '2401.12345',
            createdAt: now.toISOString(),
            paper: {
                id: '2401.12345',
                authors: ['Alice Nguyen'],
                summary: 'Cached summary.'
            }
        });
    });

    it('rejects favorite operations for missing papers', async () => {
        await expect(service.favoritePaper('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundError);
        await expect(service.unfavoritePaper('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundError);
    });
});