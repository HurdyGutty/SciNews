import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { InsightsPanel } from './InsightsPanel';
import * as insightApi from '../services/insightApi';

vi.mock('../services/insightApi', () => ({
    getRelatedPapers: vi.fn(),
    getTopicTrends: vi.fn(),
    getMustReadPapers: vi.fn(),
    getDuplicateCandidates: vi.fn()
}));

describe('InsightsPanel', () => {
    it('renders successful insight sections and preserves partial data when one section fails', async () => {
        vi.mocked(insightApi.getRelatedPapers).mockResolvedValue({
            related: [{ paperId: 'paper-2', title: 'Related Graph Paper', score: 8.5, reasons: ['shared_topic'] }]
        });
        vi.mocked(insightApi.getTopicTrends).mockResolvedValue({
            trends: [{ topicId: 'topic-ai', topicName: 'AI', paperCount: 3 }]
        });
        vi.mocked(insightApi.getMustReadPapers).mockResolvedValue({
            items: [{ paperId: 'paper-3', title: 'Must Read Paper', score: 17.25 }]
        });
        vi.mocked(insightApi.getDuplicateCandidates).mockRejectedValue(new Error('Duplicate service unavailable'));

        render(
            <MemoryRouter>
                <InsightsPanel paperId="paper-1" />
            </MemoryRouter>
        );

        expect(screen.getByText('Discovery insights')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByText('Related Graph Paper')).toBeInTheDocument();
        });

        expect(screen.getByText('AI')).toBeInTheDocument();
        expect(screen.getByText('Must Read Paper')).toBeInTheDocument();
        expect(screen.getByText('Some insight sections could not be loaded.')).toBeInTheDocument();
        expect(screen.getByText('Duplicate candidates: Duplicate service unavailable')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Related Graph Paper' })).toHaveAttribute('href', '/papers/paper-2');
    });
});