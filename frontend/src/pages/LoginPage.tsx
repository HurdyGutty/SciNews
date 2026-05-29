import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

type Notification = {
    type: 'success' | 'error';
    text: string;
};

type LoginFormErrors = {
    email?: string;
    password?: string;
};

function validateLoginForm(email: string, password: string): LoginFormErrors {
    const errors: LoginFormErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
        errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        errors.email = 'Enter a valid email address.';
    }

    if (!password) {
        errors.password = 'Password is required.';
    }

    return errors;
}

function hasErrors(errors: LoginFormErrors) {
    return Object.values(errors).some(Boolean);
}

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [notification, setNotification] = useState<Notification | null>(null);
    const [errors, setErrors] = useState<LoginFormErrors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const nextErrors = validateLoginForm(email, password);
        setErrors(nextErrors);
        if (hasErrors(nextErrors)) {
            setNotification({ type: 'error', text: 'Please fix the highlighted fields before logging in.' });
            return;
        }

        setIsSubmitting(true);
        setNotification(null);

        try {
            await login({ email, password });
            setNotification({ type: 'success', text: 'Login successful.' });
            setEmail('');
            setPassword('');
            setErrors({});
            navigate('/profile');
        } catch (error) {
            setNotification({ type: 'error', text: error instanceof Error ? error.message : 'Login failed.' });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Log in</h2>
            <form className="mt-5 space-y-4" noValidate onSubmit={handleSubmit}>
                <label className="block text-sm font-medium text-slate-200">
                    Email
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        type="email"
                        value={email}
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setErrors((current) => ({ ...current, email: undefined }));
                        }}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'login-email-error' : undefined}
                        required
                    />
                    {errors.email ? <p id="login-email-error" className="mt-1 text-xs text-rose-300">{errors.email}</p> : null}
                </label>
                <label className="block text-sm font-medium text-slate-200">
                    Password
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        type="password"
                        value={password}
                        onChange={(event) => {
                            setPassword(event.target.value);
                            setErrors((current) => ({ ...current, password: undefined }));
                        }}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? 'login-password-error' : undefined}
                        required
                    />
                    {errors.password ? <p id="login-password-error" className="mt-1 text-xs text-rose-300">{errors.password}</p> : null}
                </label>
                <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60" disabled={isSubmitting}>
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </button>
                {notification ? (
                    <p
                        className={`rounded-lg border px-3 py-2 text-sm ${notification.type === 'success'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                            : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                            }`}
                        role="alert"
                    >
                        {notification.text}
                    </p>
                ) : null}
            </form>
        </section>
    );
}