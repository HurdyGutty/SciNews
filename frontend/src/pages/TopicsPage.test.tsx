import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TopicsPage } from './TopicsPage';
import * as topicApi from '../services/topicApi';
import type { Topic } from '../services/topicApi';

const authState = vi.hoisted(() => ({
    user: null as { id: string; email: string } | null,
    token: null as string | null
}));

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        user: authState.user,
        token: authState.token
    })
}));

vi.mock('../services/topicApi', () => ({
    listTopics: vi.fn(),
    createTopic: vi.fn(),
    updateTopic: vi.fn(),
    deleteTopic: vi.fn(),
    subscribeToTopic: vi.fn(),
    unsubscribeFromTopic: vi.fn()
}));

const topic: Topic = {
    id: 'topic-1',
    name: 'Machine Learning',
    normalizedName: 'machine learning',
    isSubscribed: false,
    createdAt: '2026-05-27T00:00:00.000Z',
    updatedAt: '2026-05-27T00:00:00.000Z'
};

function authenticate() {
    authState.user = { id: 'user-1', email: 'alice@example.com' };
    authState.token = 'token';
}

describe('TopicsPage', () => {
    beforeEach(() => {
        authState.user = null;
        authState.token = null;
        vi.clearAllMocks();
    });

    it('asks unauthenticated users to log in', () => {
        render(<TopicsPage />);

        expect(screen.getByText('Log in to create and follow research topics.')).toBeInTheDocument();
        expect(topicApi.listTopics).not.toHaveBeenCalled();
    });

    it('loads and renders topics for authenticated users', async () => {
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });

        render(<TopicsPage />);

        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledWith(false));
        expect(await screen.findByText('Machine Learning')).toBeInTheDocument();
        expect(screen.getByText('Available')).toBeInTheDocument();
    });

    it('does not call createTopic for blank topic names', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [] });

        render(<TopicsPage />);
        await screen.findByText('No topics found.');
        await user.click(screen.getByRole('button', { name: 'Add topic' }));

        expect(topicApi.createTopic).not.toHaveBeenCalled();
    });

    it('creates a topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValueOnce({ topics: [] }).mockResolvedValueOnce({ topics: [topic] });
        vi.mocked(topicApi.createTopic).mockResolvedValue({ topic });

        render(<TopicsPage />);
        await screen.findByText('No topics found.');

        await user.type(screen.getByPlaceholderText('Machine Learning'), 'Machine Learning');
        await user.click(screen.getByRole('button', { name: 'Add topic' }));

        await waitFor(() => expect(topicApi.createTopic).toHaveBeenCalledWith({ name: 'Machine Learning' }));
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledTimes(2));
    });

    it('subscribes to an available topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });
        vi.mocked(topicApi.subscribeToTopic).mockResolvedValue({ topicId: topic.id, subscribed: true });

        render(<TopicsPage />);
        await screen.findByText('Machine Learning');

        await user.click(screen.getByRole('button', { name: 'Subscribe' }));

        await waitFor(() => expect(topicApi.subscribeToTopic).toHaveBeenCalledWith(topic.id));
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledTimes(2));
    });

    it('displays API errors', async () => {
        authenticate();
        vi.mocked(topicApi.listTopics).mockRejectedValue(new Error('Unable to load topics.'));

        render(<TopicsPage />);

        expect(await screen.findByText('Unable to load topics.')).toBeInTheDocument();
    });
});