import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PaperDetailPage } from './PaperDetailPage';
import * as paperApi from '../services/paperApi';
import type { Paper } from '../services/paperApi';

vi.mock('../components/InsightsPanel', () => ({
    InsightsPanel: () => <div data-testid="insights-panel" />
}));

vi.mock('../hooks/useSse', () => ({
    useSse: () => ({
        status: 'idle',
        lastEvent: null,
        error: null
    })
}));

vi.mock('../services/favoriteApi', () => ({
    favoritePaper: vi.fn(),
    unfavoritePaper: vi.fn()
}));

vi.mock('../services/paperApi', () => ({
    getPaperDetail: vi.fn(),
    summarizePaper: vi.fn()
}));

const basePaper: Paper = {
    id: '2401.12345',
    title: 'AI Agents for Science',
    abstract: 'This paper studies agentic systems for scientific discovery.',
    authors: ['Alice Nguyen'],
    categories: ['cs.AI'],
    publishDate: '2026-05-01T00:00:00.000Z',
    sourceLink: 'https://arxiv.org/abs/2401.12345',
    pdfLink: 'https://arxiv.org/pdf/2401.12345',
    summary: 'A cached summary.',
    isFavorited: false,
    topics: [{ id: 'topic-1', name: 'AI' }]
};

function renderPage() {
    return render(
        <MemoryRouter initialEntries={[`/papers/${basePaper.id}`]}>
            <Routes>
                <Route element={<PaperDetailPage />} path="/papers/:paperId" />
            </Routes>
        </MemoryRouter>
    );
}

describe('PaperDetailPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders cached summaries without auto-generating a new summary', async () => {
        vi.mocked(paperApi.getPaperDetail).mockResolvedValue({ paper: basePaper });

        renderPage();

        expect(await screen.findByText('AI Agents for Science')).toBeInTheDocument();
        expect(screen.getByText('A cached summary.')).toBeInTheDocument();
        expect(paperApi.summarizePaper).not.toHaveBeenCalled();
    });

    it('auto-generates and displays a missing summary', async () => {
        vi.mocked(paperApi.getPaperDetail).mockResolvedValue({ paper: { ...basePaper, summary: null } });
        vi.mocked(paperApi.summarizePaper).mockResolvedValue({
            paperId: basePaper.id,
            summary: 'Generated Ollama summary.',
            cached: false
        });

        renderPage();

        expect(await screen.findByText('AI Agents for Science')).toBeInTheDocument();
        await waitFor(() => expect(paperApi.summarizePaper).toHaveBeenCalledWith(basePaper.id));
        expect(await screen.findByText('Generated Ollama summary.')).toBeInTheDocument();
        expect(screen.getByText('Generated and cached a new summary.')).toBeInTheDocument();
    });

    it('shows a loading message while local AI summary generation is running', async () => {
        vi.mocked(paperApi.getPaperDetail).mockResolvedValue({ paper: { ...basePaper, summary: null } });
        vi.mocked(paperApi.summarizePaper).mockReturnValue(new Promise(() => undefined));

        renderPage();

        await waitFor(() => expect(screen.getAllByText('Generating summary with local AI. Please wait...').length).toBeGreaterThan(0));
        expect(screen.getByRole('button', { name: 'Generating summary...' })).toBeDisabled();
    });

    it('shows an error and retry button when automatic summary generation fails', async () => {
        vi.mocked(paperApi.getPaperDetail).mockResolvedValue({ paper: { ...basePaper, summary: null } });
        vi.mocked(paperApi.summarizePaper).mockRejectedValue(new Error('Unable to connect to Ollama summarization service.'));

        renderPage();

        expect(await screen.findByText('Unable to connect to Ollama summarization service.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry summary' })).toBeEnabled();
    });
});