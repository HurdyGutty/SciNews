import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LoginPage } from './LoginPage';

const loginMock = vi.fn();

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        login: loginMock
    })
}));

function renderLoginPage() {
    return render(
        <MemoryRouter>
            <LoginPage />
        </MemoryRouter>
    );
}

describe('LoginPage validation', () => {
    beforeEach(() => {
        loginMock.mockReset();
    });

    it('shows field errors and an alert without calling login when submitting an empty form', async () => {
        const user = userEvent.setup();
        renderLoginPage();

        await user.click(screen.getByRole('button', { name: 'Log in' }));

        expect(screen.getByText('Email is required.')).toBeInTheDocument();
        expect(screen.getByText('Password is required.')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields before logging in.');
        expect(loginMock).not.toHaveBeenCalled();
    });

    it('validates email format before calling login', async () => {
        const user = userEvent.setup();
        renderLoginPage();

        await user.type(screen.getByLabelText('Email'), 'not-an-email');
        await user.type(screen.getByLabelText('Password'), 'StrongPass1!');
        await user.click(screen.getByRole('button', { name: 'Log in' }));

        expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields before logging in.');
        expect(loginMock).not.toHaveBeenCalled();
    });
});