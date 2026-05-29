import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

type Notification = {
    type: 'success' | 'error';
    text: string;
};

type RegisterFormErrors = {
    username?: string;
    email?: string;
    password?: string;
};

function validateRegisterForm(username: string, email: string, password: string): RegisterFormErrors {
    const errors: RegisterFormErrors = {};
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) {
        errors.username = 'Username is required.';
    }

    if (!trimmedEmail) {
        errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        errors.email = 'Enter a valid email address.';
    }

    if (!password) {
        errors.password = 'Password is required.';
    } else if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters.';
    } else if (!/[a-z]/.test(password)) {
        errors.password = 'Password must include at least one lowercase letter.';
    } else if (!/[A-Z]/.test(password)) {
        errors.password = 'Password must include at least one uppercase letter.';
    } else if (!/\d/.test(password)) {
        errors.password = 'Password must include at least one digit.';
    } else if (!/[^A-Za-z0-9]/.test(password)) {
        errors.password = 'Password must include at least one special character.';
    }

    return errors;
}

function hasErrors(errors: RegisterFormErrors) {
    return Object.values(errors).some(Boolean);
}

export function RegisterPage() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [notification, setNotification] = useState<Notification | null>(null);
    const [errors, setErrors] = useState<RegisterFormErrors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const nextErrors = validateRegisterForm(username, email, password);
        setErrors(nextErrors);
        if (hasErrors(nextErrors)) {
            setNotification({ type: 'error', text: 'Please fix the highlighted fields before registering.' });
            return;
        }

        setIsSubmitting(true);
        setNotification(null);

        try {
            await register({ username, email, password });
            setNotification({ type: 'success', text: 'Registration successful. You are now logged in.' });
            setUsername('');
            setEmail('');
            setPassword('');
            setErrors({});
            navigate('/profile');
        } catch (error) {
            setNotification({ type: 'error', text: error instanceof Error ? error.message : 'Registration failed.' });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Create account</h2>
            <form className="mt-5 space-y-4" noValidate onSubmit={handleSubmit}>
                <label className="block text-sm font-medium text-slate-200">
                    Username
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        value={username}
                        onChange={(event) => {
                            setUsername(event.target.value);
                            setErrors((current) => ({ ...current, username: undefined }));
                        }}
                        aria-invalid={Boolean(errors.username)}
                        aria-describedby={errors.username ? 'register-username-error' : undefined}
                        required
                    />
                    {errors.username ? <p id="register-username-error" className="mt-1 text-xs text-rose-300">{errors.username}</p> : null}
                </label>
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
                        aria-describedby={errors.email ? 'register-email-error' : undefined}
                        required
                    />
                    {errors.email ? <p id="register-email-error" className="mt-1 text-xs text-rose-300">{errors.email}</p> : null}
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
                        aria-describedby={errors.password ? 'register-password-error register-password-help' : 'register-password-help'}
                        required
                    />
                    <p id="register-password-help" className="mt-1 text-xs text-slate-400">
                        Use 8+ characters with uppercase, lowercase, digit, and special character.
                    </p>
                    {errors.password ? <p id="register-password-error" className="mt-1 text-xs text-rose-300">{errors.password}</p> : null}
                </label>
                <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60" disabled={isSubmitting}>
                    {isSubmitting ? 'Creating...' : 'Register'}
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