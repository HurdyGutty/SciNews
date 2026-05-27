import { useState, type FormEvent } from 'react';

import { useAuth } from '../hooks/useAuth';

export function RegisterPage() {
    const { register } = useAuth();
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsSubmitting(true);
        setMessage(null);

        try {
            await register({ username, email, password });
            setMessage('Registration successful. You can now log in.');
            setUsername('');
            setEmail('');
            setPassword('');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Registration failed.');
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Create account</h2>
            <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
                <label className="block text-sm font-medium text-slate-200">
                    Username
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        required
                    />
                </label>
                <label className="block text-sm font-medium text-slate-200">
                    Email
                    <input
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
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
                    {isSubmitting ? 'Creating...' : 'Register'}
                </button>
                {message ? <p className="text-sm text-slate-300">{message}</p> : null}
            </form>
        </section>
    );
}