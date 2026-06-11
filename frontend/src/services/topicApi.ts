import { apiClient } from './apiClient';

export type Topic = {
    id: string;
    name: string;
    normalizedName: string;
    query: string;
    visibility: 'CURATED' | 'USER_PRIVATE';
    createdByUserId: string | null;
    categories: ArxivCategory[];
    isSubscribed: boolean;
    createdAt: string;
    updatedAt: string;
};

export type ArxivCategory = {
    code: string;
    label: string;
    group: string | null;
};

export type TopicInput = {
    name: string;
    query?: string;
    categoryCodes: string[];
};

export type TopicListOptions = {
    subscribedOnly?: boolean;
    visibility?: Topic['visibility'];
};

export function listTopics(options: TopicListOptions = {}): Promise<{ topics: Topic[] }> {
    const params = new URLSearchParams();
    if (options.subscribedOnly) {
        params.set('subscribedOnly', 'true');
    }
    if (options.visibility) {
        params.set('visibility', options.visibility);
    }

    const query = params.toString();
    return apiClient.get(`/topics${query ? `?${query}` : ''}`);
}

export function createTopic(input: TopicInput): Promise<{ topic: Topic }> {
    return apiClient.post('/topics', input);
}

export function createCuratedTopic(input: TopicInput): Promise<{ topic: Topic }> {
    return apiClient.post('/topics/curated', input);
}

export function updateTopic(topicId: string, input: TopicInput): Promise<{ topic: Topic }> {
    return apiClient.patch(`/topics/${topicId}`, input);
}

export function deleteTopic(topicId: string): Promise<void> {
    return apiClient.delete(`/topics/${topicId}`);
}

export function subscribeToTopic(topicId: string): Promise<{ topicId: string; subscribed: true }> {
    return apiClient.post(`/topics/${topicId}/subscribe`);
}

export function unsubscribeFromTopic(topicId: string): Promise<{ topicId: string; subscribed: false }> {
    return apiClient.delete(`/topics/${topicId}/subscribe`);
}

export function listArxivCategories(): Promise<{ categories: ArxivCategory[] }> {
    return apiClient.get('/arxiv-categories');
}