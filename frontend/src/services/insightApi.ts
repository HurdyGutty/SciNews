import { apiClient } from './apiClient';

export type RelatedPaper = {
    paperId: string;
    title: string;
    score: number;
    reasons: string[];
};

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

export type DuplicateCandidate = {
    leftPaperId: string;
    rightPaperId: string;
    score: number;
    reasons: string[];
};

export function getRelatedPapers(paperId: string, limit = 5): Promise<{ related: RelatedPaper[] }> {
    return apiClient.get(`/insights/papers/${encodeURIComponent(paperId)}/related?limit=${limit}`);
}

export function getTopicTrends(since?: string): Promise<{ trends: TopicTrend[] }> {
    const suffix = since ? `?since=${encodeURIComponent(since)}` : '';
    return apiClient.get(`/insights/topics/trends${suffix}`);
}

export function getMustReadPapers(limit = 5): Promise<{ items: MustReadPaper[] }> {
    return apiClient.get(`/insights/papers/must-read?limit=${limit}`);
}

export function getDuplicateCandidates(threshold = 0.6): Promise<{ candidates: DuplicateCandidate[] }> {
    return apiClient.get(`/insights/papers/duplicates?threshold=${threshold}`);
}