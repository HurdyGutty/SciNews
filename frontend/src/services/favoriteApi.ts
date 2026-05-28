import { apiClient } from './apiClient';
import type { PaperListQuery } from './paperApi';

export type FavoriteToggleResult = {
    paperId: string;
    favorited: boolean;
};

export type FavoritePaper = {
    id: string;
    title: string;
    authors: string[];
    publishDate: string;
    sourceLink: string;
    summary: string | null;
};

export type FavoriteListItem = {
    paperId: string;
    createdAt: string;
    paper: FavoritePaper;
};

export type PaginatedFavorites = {
    items: FavoriteListItem[];
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
};

export type FavoriteListQuery = Pick<PaperListQuery, 'page' | 'pageSize'>;

export function favoritePaper(paperId: string): Promise<FavoriteToggleResult> {
    return apiClient.post(`/papers/${encodeURIComponent(paperId)}/favorite`);
}

export function unfavoritePaper(paperId: string): Promise<FavoriteToggleResult> {
    return apiClient.delete(`/papers/${encodeURIComponent(paperId)}/favorite`);
}

export function listFavorites(query: FavoriteListQuery = {}): Promise<PaginatedFavorites> {
    const params = new URLSearchParams();

    if (query.page !== undefined) {
        params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
        params.set('pageSize', String(query.pageSize));
    }

    const suffix = params.toString() ? `?${params.toString()}` : '';

    return apiClient.get(`/favorites${suffix}`);
}