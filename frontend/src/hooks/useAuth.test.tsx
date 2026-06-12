import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, useAuth } from './useAuth';
import * as authApi from '../services/authApi';
import type { UserProfile } from '../services/authApi';

vi.mock('../services/authApi', () => ({
    register: vi.fn(),
    login: vi.fn(),
    getCurrentUser: vi.fn()
}));

const user: UserProfile = {
    id: 'user-1',
    username: 'alice',
    email: 'alice@example.com',
    role: 'USER',
    createdAt: '2026-05-27T00:00:00.000Z',
    updatedAt: '2026-05-27T00:00:00.000Z'
};

function Harness() {
    const auth = useAuth();

    return (
        <div>
            <p data-testid="loading">{auth.isLoading ? 'loading' : 'ready'}</p>
            <p data-testid="user">{auth.user?.email ?? 'anonymous'}</p>
            <p data-testid="token">{auth.token ?? 'no-token'}</p>
            <button
                onClick={() => void auth.register({ username: 'alice', email: 'alice@example.com', password: 'StrongPass1!' })}
            >
                Register
            </button>
            <button onClick={() => void auth.login({ email: 'alice@example.com', password: 'StrongPass1!' })}>Login</button>
        </div>
    );
}

function renderHarness() {
    return render(
        <AuthProvider>
            <Harness />
        </AuthProvider>
    );
}

describe('AuthProvider', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('persists the returned token and user when registration auto-logs in', async () => {
        vi.mocked(authApi.register).mockResolvedValue({
            accessToken: 'register-token',
            tokenType: 'Bearer',
            expiresIn: 7200,
            user
        });

        renderHarness();

        await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

        await act(async () => {
            screen.getByRole('button', { name: 'Register' }).click();
        });

        expect(localStorage.getItem('scinews.authToken')).toBe('register-token');
        expect(screen.getByTestId('token')).toHaveTextContent('register-token');
        expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com');
    });

    it('persists the returned token and user when logging in', async () => {
        vi.mocked(authApi.login).mockResolvedValue({
            accessToken: 'login-token',
            tokenType: 'Bearer',
            expiresIn: 7200,
            user
        });

        renderHarness();

        await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

        await act(async () => {
            screen.getByRole('button', { name: 'Login' }).click();
        });

        expect(localStorage.getItem('scinews.authToken')).toBe('login-token');
        expect(screen.getByTestId('token')).toHaveTextContent('login-token');
        expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com');
    });

    it('clears an invalid stored token on reload', async () => {
        localStorage.setItem('scinews.authToken', 'stale-token');
        vi.mocked(authApi.getCurrentUser).mockRejectedValue(new Error('Unauthorized'));

        renderHarness();

        await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

        expect(localStorage.getItem('scinews.authToken')).toBeNull();
        expect(screen.getByTestId('token')).toHaveTextContent('no-token');
        expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    });
});