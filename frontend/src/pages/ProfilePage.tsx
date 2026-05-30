import { useAuth } from '../hooks/useAuth';

export function ProfilePage() {
    const { user, isLoading, logout, refreshUser } = useAuth();

    if (isLoading) {
        return <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">Loading profile...</section>;
    }

    if (!user) {
        return (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <h2 className="text-2xl font-semibold">Profile</h2>
                <p className="mt-3 text-slate-300">Log in to view your protected profile.</p>
            </section>
        );
    }

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Profile</h2>
            <dl className="mt-5 space-y-3 text-sm">
                <div>
                    <dt className="text-slate-400">Username</dt>
                    <dd className="text-slate-100">{user.username}</dd>
                </div>
                <div>
                    <dt className="text-slate-400">Email</dt>
                    <dd className="text-slate-100">{user.email}</dd>
                </div>
                <div>
                    <dt className="text-slate-400">Role</dt>
                    <dd className="text-slate-100">{user.role}</dd>
                </div>
            </dl>
            <div className="mt-5 flex gap-3">
                <button className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold" onClick={() => void refreshUser()}>
                    Refresh
                </button>
                <button className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950" onClick={logout}>
                    Log out
                </button>
            </div>
        </section>
    );
}