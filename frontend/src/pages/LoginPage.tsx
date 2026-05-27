import { useState, type FormEvent } from 'react';

import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
    const { login } = useAuth();
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsSubmitting(true);
        setMessage(null);

        try {
            await login({ identifier, password });
            setMessage('Login successful.');
            setIdentifier('');
            setPassword('');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Login failed.');
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Log in</h2>
            <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
                <label className="block text-sm font-medium text-slate-200">
                    Email or username
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        value={identifier}
                        onChange={(event) => setIdentifier(event.target.value)}
                        required
                    />
                </label>
                <label className="block text-sm font-medium text-slate-200">
                    Password
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                    />
                </label>
                <button className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60" disabled={isSubmitting}>
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </button>
                {message ? <p className="text-sm text-slate-300">{message}</p> : null}
            </form>
        </section>
    );
}