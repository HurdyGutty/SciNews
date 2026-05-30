import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from './AppRoutes';
import type { UserProfile } from '../services/authApi';

const authState = vi.hoisted(() => ({
    user: null as UserProfile | null,
    token: null as string | null,
    isLoading: false
}));

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        user: authState.user,
        token: authState.token,
        isLoading: authState.isLoading,
        register: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn()
    })
}));

vi.mock('../pages/TopicsPage', () => ({ TopicsPage: () => <div>Topics page</div> }));
vi.mock('../pages/PapersPage', () => ({ PapersPage: () => <div>Papers page</div> }));
vi.mock('../pages/PaperDetailPage', () => ({ PaperDetailPage: () => <div>Paper detail page</div> }));
vi.mock('../pages/FavoritesPage', () => ({ FavoritesPage: () => <div>Favorites page</div> }));

const user: UserProfile = {
    id: 'user-1',
    username: 'alice',
    email: 'alice@example.com',
    role: 'USER',
    createdAt: '2026-05-27T00:00:00.000Z',
    updatedAt: '2026-05-27T00:00:00.000Z'
};

function renderAt(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
        </MemoryRouter>
    );
}

describe('AppRoutes auth redirects', () => {
    beforeEach(() => {
        authState.user = null;
        authState.token = null;
        authState.isLoading = false;
    });

    it('redirects unauthenticated users from protected routes to login', async () => {
        renderAt('/profile');

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
        });
    });

    it('redirects authenticated users from login to profile', async () => {
        authState.user = user;
        authState.token = 'token';

        renderAt('/login');

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
        });
        expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    });

    it('redirects authenticated users from register to profile', async () => {
        authState.user = user;
        authState.token = 'token';

        renderAt('/register');

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
        });
        expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    });
});