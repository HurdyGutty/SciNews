import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ErrorBoundary } from './ErrorBoundary';

function ThrowingChild(): ReactElement {
    throw new Error('Exploded UI');
}

describe('ErrorBoundary', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders a graceful fallback when a child component throws', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        render(
            <ErrorBoundary>
                <ThrowingChild />
            </ErrorBoundary>
        );

        expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
        expect(screen.getByText(/unexpected error/i)).toBeInTheDocument();
        expect(screen.getByText('Exploded UI')).toBeInTheDocument();
    });
});