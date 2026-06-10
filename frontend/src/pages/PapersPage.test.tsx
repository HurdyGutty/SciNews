import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PapersPage } from './PapersPage';
import * as favoriteApi from '../services/favoriteApi';
import * as paperApi from '../services/paperApi';
import type { Paper } from '../services/paperApi';

const authState = vi.hoisted(() => ({
    user: {
        id: 'user-1',
        username: 'alice',
        email: 'alice@example.com',
        role: 'USER' as 'USER' | 'ADMIN',
        createdAt: '2026-05-27T00:00:00.000Z',
        updatedAt: '2026-05-27T00:00:00.000Z'
    }
}));

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        user: authState.user
    })
}));

vi.mock('../hooks/useSse', () => ({
    useSse: () => ({
        status: 'idle',
        events: [],
        lastEvent: null,
        error: null
    })
}));

vi.mock('../services/paperApi', () => ({
    listPapers: vi.fn(),
    triggerPaperFetch: vi.fn()
}));

vi.mock('../services/favoriteApi', () => ({
    favoritePaper: vi.fn(),
    unfavoritePaper: vi.fn()
}));

const paper: Paper = {
    id: '2401.12345',
    title: 'AI Agents for Science',
    authors: ['Alice Nguyen'],
    categories: ['cs.AI'],
    publishDate: '2026-05-01T00:00:00.000Z',
    sourceLink: 'https://arxiv.org/abs/2401.12345',
    pdfLink: 'https://arxiv.org/pdf/2401.12345',
    summary: 'A cached summary.',
    isFavorited: false,
    topics: [{ id: 'topic-1', name: 'AI' }]
};

function mockPaperList(items: Paper[] = [paper]) {
    vi.mocked(paperApi.listPapers).mockResolvedValue({
        items,
        page: 1,
        pageSize: 10,
        totalItems: items.length,
        totalPages: items.length > 0 ? 1 : 0
    });
}

function renderPage() {
    return render(
        <MemoryRouter>
            <PapersPage />
        </MemoryRouter>
    );
}

describe('PapersPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authState.user = {
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            role: 'USER',
            createdAt: '2026-05-27T00:00:00.000Z',
            updatedAt: '2026-05-27T00:00:00.000Z'
        };
    });

    it('loads and renders papers', async () => {
        mockPaperList();

        renderPage();

        expect(await screen.findByText('AI Agents for Science')).toBeInTheDocument();
        expect(screen.getByText(/Alice Nguyen/)).toBeInTheDocument();
        expect(screen.getByText('A cached summary.')).toBeInTheDocument();
        expect(paperApi.listPapers).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 10 }));
    });

    it('shows an empty state when no papers match', async () => {
        mockPaperList([]);

        renderPage();

        expect(await screen.findByText('No papers found.')).toBeInTheDocument();
    });

    it('applies keyword, topic, category, author, and date filters', async () => {
        const user = userEvent.setup();
        mockPaperList();

        renderPage();
        await screen.findByText('AI Agents for Science');

        await user.type(screen.getByPlaceholderText('Search title or abstract'), 'agents');
        await user.type(screen.getByPlaceholderText('Topic ID'), 'topic-1');
        await user.type(screen.getByPlaceholderText('Category, e.g. cs.AI'), 'cs.AI');
        await user.type(screen.getByPlaceholderText('Author'), 'Alice');
        await user.type(screen.getByLabelText('Publish date from'), '2026-01-01');
        await user.type(screen.getByLabelText('Publish date to'), '2026-12-31');
        await user.click(screen.getByRole('button', { name: 'Search' }));

        await waitFor(() => expect(paperApi.listPapers).toHaveBeenLastCalledWith(expect.objectContaining({
            page: 1,
            pageSize: 10,
            keyword: 'agents',
            topicId: 'topic-1',
            category: 'cs.AI',
            author: 'Alice',
            publishedFrom: '2026-01-01',
            publishedTo: '2026-12-31'
        })));
    });

    it('favorites a paper and refreshes the list', async () => {
        const user = userEvent.setup();
        mockPaperList();
        vi.mocked(favoriteApi.favoritePaper).mockResolvedValue({ paperId: paper.id, favorited: true });

        renderPage();
        await screen.findByText('AI Agents for Science');

        await user.click(screen.getByRole('button', { name: 'Favorite' }));

        await waitFor(() => expect(favoriteApi.favoritePaper).toHaveBeenCalledWith(paper.id));
        await waitFor(() => expect(paperApi.listPapers).toHaveBeenCalledTimes(2));
    });

    it('shows an admin fetch button for admins and refreshes after fetching', async () => {
        const user = userEvent.setup();
        authState.user = { ...authState.user, role: 'ADMIN' };
        mockPaperList();
        vi.mocked(paperApi.triggerPaperFetch).mockResolvedValue({
            results: [
                {
                    topicId: 'topic-1',
                    status: 'completed',
                    fetchedCount: 1,
                    createdCount: 1,
                    deduplicatedCount: 0
                }
            ]
        });

        renderPage();
        await screen.findByText('AI Agents for Science');

        await user.click(screen.getByRole('button', { name: 'Admin fetch papers' }));

        await waitFor(() => expect(paperApi.triggerPaperFetch).toHaveBeenCalledWith(1));
        expect(await screen.findByText(/Fetch finished for 1 topic/)).toBeInTheDocument();
        await waitFor(() => expect(paperApi.listPapers).toHaveBeenCalledTimes(2));
    });

    it('hides the admin fetch button for regular users', async () => {
        mockPaperList();

        renderPage();
        await screen.findByText('AI Agents for Science');

        expect(screen.queryByRole('button', { name: 'Admin fetch papers' })).not.toBeInTheDocument();
    });
});