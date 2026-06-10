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
    listArxivCategories: vi.fn(),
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
    query: 'machine learning',
    visibility: 'USER_PRIVATE',
    createdByUserId: 'user-1',
    categories: [{ code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' }],
    isSubscribed: false,
    createdAt: '2026-05-27T00:00:00.000Z',
    updatedAt: '2026-05-27T00:00:00.000Z'
};

const category = { code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' };

const subscribedTopic: Topic = {
    ...topic,
    isSubscribed: true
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
        vi.mocked(topicApi.listArxivCategories).mockResolvedValue({ categories: [category] });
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

        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledWith({ subscribedOnly: false }));
        expect(await screen.findByText('Machine Learning')).toBeInTheDocument();
        expect(screen.getByText('Available')).toBeInTheDocument();
        expect(screen.getByText('cs.LG')).toBeInTheDocument();
    });

    it('does not call createTopic for blank topic names', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [] });

        render(<TopicsPage />);
        await screen.findByText('No topics yet. Add your first research topic to start tracking papers.');
        await user.click(screen.getByRole('button', { name: 'Add topic' }));

        expect(topicApi.createTopic).not.toHaveBeenCalled();
    });

    it('creates a topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValueOnce({ topics: [] }).mockResolvedValueOnce({ topics: [topic] });
        vi.mocked(topicApi.createTopic).mockResolvedValue({ topic });

        render(<TopicsPage />);
        await screen.findByText('No topics yet. Add your first research topic to start tracking papers.');

        await user.type(screen.getByPlaceholderText('Machine Learning'), 'Machine Learning');
        await user.click(screen.getByLabelText(/cs\.LG/));
        await user.click(screen.getByRole('button', { name: 'Add topic' }));

        await waitFor(() => expect(topicApi.createTopic).toHaveBeenCalledWith({ name: 'Machine Learning', query: undefined, categoryCodes: ['cs.LG'] }));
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

    it('unsubscribes from a tracked topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [subscribedTopic] });
        vi.mocked(topicApi.unsubscribeFromTopic).mockResolvedValue({ topicId: topic.id, subscribed: false });

        render(<TopicsPage />);
        await screen.findByText('Tracked');

        await user.click(screen.getByRole('button', { name: 'Unsubscribe' }));

        await waitFor(() => expect(topicApi.unsubscribeFromTopic).toHaveBeenCalledWith(topic.id));
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledTimes(2));
    });

    it('updates a topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });
        vi.mocked(topicApi.updateTopic).mockResolvedValue({ topic: { ...topic, name: 'AI Agents', normalizedName: 'ai agents' } });

        render(<TopicsPage />);
        await screen.findByText('Machine Learning');

        await user.click(screen.getByRole('button', { name: 'Edit' }));
        const editInput = screen.getByDisplayValue('Machine Learning');
        await user.clear(editInput);
        await user.type(editInput, 'AI Agents');
        await user.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(topicApi.updateTopic).toHaveBeenCalledWith(topic.id, { name: 'AI Agents', query: 'machine learning', categoryCodes: ['cs.LG'] }));
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledTimes(2));
    });

    it('cancels topic editing without updating', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });

        render(<TopicsPage />);
        await screen.findByText('Machine Learning');

        await user.click(screen.getByRole('button', { name: 'Edit' }));
        expect(screen.getByDisplayValue('Machine Learning')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(screen.queryByDisplayValue('Machine Learning')).not.toBeInTheDocument();
        expect(topicApi.updateTopic).not.toHaveBeenCalled();
    });

    it('deletes a topic and refreshes the list', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });
        vi.mocked(topicApi.deleteTopic).mockResolvedValue(undefined);

        render(<TopicsPage />);
        await screen.findByText('Machine Learning');

        await user.click(screen.getByRole('button', { name: 'Delete' }));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByText('This removes the topic from tracking lists. Fetched papers stay available.')).toBeInTheDocument();
        expect(topicApi.deleteTopic).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: 'Confirm delete' }));

        await waitFor(() => expect(topicApi.deleteTopic).toHaveBeenCalledWith(topic.id));
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledTimes(2));
    });

    it('reloads topics with subscribedOnly when the tracked-only filter is enabled', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [subscribedTopic] });

        render(<TopicsPage />);
        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledWith({ subscribedOnly: false }));

        await user.click(screen.getByLabelText('Show tracked only'));

        await waitFor(() => expect(topicApi.listTopics).toHaveBeenCalledWith({ subscribedOnly: true }));
    });

    it('shows a tracked-only empty state when no tracked topics are found', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [] });

        render(<TopicsPage />);
        await screen.findByText('No topics yet. Add your first research topic to start tracking papers.');

        await user.click(screen.getByLabelText('Show tracked only'));

        expect(await screen.findByText('You are not tracking any topics yet. Switch off tracked-only or subscribe to a topic.')).toBeInTheDocument();
    });

    it('uses an action-specific busy label while subscribing', async () => {
        const user = userEvent.setup();
        authenticate();
        vi.mocked(topicApi.listTopics).mockResolvedValue({ topics: [topic] });
        vi.mocked(topicApi.subscribeToTopic).mockImplementation(() => new Promise(() => undefined));

        render(<TopicsPage />);
        await screen.findByText('Machine Learning');

        await user.click(screen.getByRole('button', { name: 'Subscribe' }));

        expect(await screen.findByRole('button', { name: 'Subscribing...' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Add topic' })).not.toBeDisabled();
    });

    it('displays API errors', async () => {
        authenticate();
        vi.mocked(topicApi.listTopics).mockRejectedValue(new Error('Unable to load topics.'));

        render(<TopicsPage />);

        expect(await screen.findByText('Unable to load topics.')).toBeInTheDocument();
    });
});