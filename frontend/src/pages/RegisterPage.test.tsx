import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterPage } from './RegisterPage';

const registerMock = vi.fn();

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        register: registerMock
    })
}));

function renderRegisterPage() {
    return render(
        <MemoryRouter>
            <RegisterPage />
        </MemoryRouter>
    );
}

describe('RegisterPage validation', () => {
    beforeEach(() => {
        registerMock.mockReset();
    });

    it('shows field errors and an alert without calling register when submitting an empty form', async () => {
        const user = userEvent.setup();
        renderRegisterPage();

        await user.click(screen.getByRole('button', { name: 'Register' }));

        expect(screen.getByText('Username is required.')).toBeInTheDocument();
        expect(screen.getByText('Email is required.')).toBeInTheDocument();
        expect(screen.getByText('Password is required.')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields before registering.');
        expect(registerMock).not.toHaveBeenCalled();
    });

    it('validates email format and password strength before calling register', async () => {
        const user = userEvent.setup();
        renderRegisterPage();

        await user.type(screen.getByLabelText('Username'), 'alice');
        await user.type(screen.getByLabelText('Email'), 'not-an-email');
        await user.type(screen.getByLabelText(/^Password/), 'weak');
        await user.click(screen.getByRole('button', { name: 'Register' }));

        expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
        expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields before registering.');
        expect(registerMock).not.toHaveBeenCalled();
    });
});