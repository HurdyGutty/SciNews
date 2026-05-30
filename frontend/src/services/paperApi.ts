import { apiClient } from './apiClient';

export type PaperTopic = {
    id: string;
    name: string;
};

export type Paper = {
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
    topics: PaperTopic[];
    createdAt?: string;
    updatedAt?: string;
};

export type PaperListQuery = {
    page?: number;
    pageSize?: number;
    keyword?: string;
    topicId?: string;
    category?: string;
    author?: string;
    publishedFrom?: string;
    publishedTo?: string;
};

export type PaginatedPapers = {
    items: Paper[];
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

export type FetchTopicResult = {
    topicId: string;
    status: 'completed';
    fetchedCount: number;
    createdCount: number;
    deduplicatedCount: number;
};

export type FetchTopicFailure = {
    topicId: string;
    status: 'failed';
    code: 'UPSTREAM_ERROR';
    message: string;
};

export type ManualFetchResult = {
    results: Array<FetchTopicResult | FetchTopicFailure>;
};

export function listPapers(query: PaperListQuery = {}): Promise<PaginatedPapers> {
    const params = toSearchParams(query);
    const suffix = params.toString() ? `?${params.toString()}` : '';

    return apiClient.get(`/papers${suffix}`);
}

export function getPaperDetail(paperId: string): Promise<{ paper: Paper }> {
    return apiClient.get(`/papers/${encodeURIComponent(paperId)}`);
}

export function summarizePaper(paperId: string): Promise<PaperSummaryResult> {
    return apiClient.post(`/papers/${encodeURIComponent(paperId)}/summary`);
}

export function triggerPaperFetch(maxResults = 1): Promise<ManualFetchResult> {
    return apiClient.post(`/papers/fetch?maxResults=${encodeURIComponent(String(maxResults))}`);
}

function toSearchParams(query: PaperListQuery): URLSearchParams {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            params.set(key, String(value));
        }
    });

    return params;
}