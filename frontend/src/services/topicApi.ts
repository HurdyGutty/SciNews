import { apiClient } from './apiClient';

export type Topic = {
    id: string;
    name: string;
    normalizedName: string;
    isSubscribed: boolean;
    createdAt: string;
    updatedAt: string;
};

export type TopicInput = {
    name: string;
};

export function listTopics(subscribedOnly = false): Promise<{ topics: Topic[] }> {
    const query = subscribedOnly ? '?subscribedOnly=true' : '';
    return apiClient.get(`/topics${query}`);
}

export function createTopic(input: TopicInput): Promise<{ topic: Topic }> {
    return apiClient.post('/topics', input);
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