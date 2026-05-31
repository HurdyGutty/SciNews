import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';
import { FavoritesPage } from '../pages/FavoritesPage';
import { LoginPage } from '../pages/LoginPage';
import { PaperDetailPage } from '../pages/PaperDetailPage';
import { PapersPage } from '../pages/PapersPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { TopicsPage } from '../pages/TopicsPage';

function AppLayout() {
    const { user, logout, isLoading } = useAuth();

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">
            <header className="border-b border-slate-800 bg-slate-950/95">
                <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-5 md:flex-row md:items-center md:justify-between">
                    <div>
                        <Link className="inline-flex items-center gap-3 text-3xl font-bold" to="/">
                            <img alt="" aria-hidden="true" className="h-10 w-10 rounded-xl object-contain" src="/SciNews_logo.png" />
                            <span>SciNews</span>
                        </Link>
                        <p className="mt-2 text-sm text-slate-300">Track topics, browse papers, and discover research insights.</p>
                    </div>
                    <nav className="flex flex-wrap items-center gap-3 text-sm">
                        <Link className="rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400" to="/topics">
                            Topics
                        </Link>
                        <Link className="rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400" to="/papers">
                            Papers
                        </Link>
                        <Link className="rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400" to="/favorites">
                            Favorites
                        </Link>
                        <Link className="rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400" to="/profile">
                            Profile
                        </Link>
                        {user ? (
                            <button className="rounded-lg bg-slate-100 px-3 py-2 font-semibold text-slate-950" onClick={logout}>
                                Log out
                            </button>
                        ) : (
                            <>
                                <Link className="rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400" to="/login">
                                    Log in
                                </Link>
                                <Link className="rounded-lg bg-cyan-400 px-3 py-2 font-semibold text-slate-950" to="/register">
                                    Register
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-6 py-10">
                {isLoading ? <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">Loading session...</p> : <Outlet />}
            </main>
        </div>
    );
}

function AuthPage() {
    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <RegisterPage />
            <LoginPage />
        </div>
    );
}

function HomePage() {
    const { user } = useAuth();

    return (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl">
            <h1 className="text-3xl font-bold">Welcome to SciNews</h1>
            <p className="mt-3 max-w-2xl text-slate-300">
                {user
                    ? 'Continue by managing your followed research topics or viewing your account profile.'
                    : 'Create an account or log in to manage followed research topics and unlock protected paper workflows.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
                <Link className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950" to={user ? '/topics' : '/register'}>
                    {user ? 'Manage topics' : 'Get started'}
                </Link>
                {!user ? (
                    <Link className="rounded-lg border border-slate-700 px-4 py-2 font-semibold" to="/login">
                        Log in
                    </Link>
                ) : null}
            </div>
        </section>
    );
}

function ProtectedRoute() {
    const { user, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">Checking authentication...</p>;
    }

    if (!user) {
        return <Navigate replace state={{ from: location }} to="/login" />;
    }

    return <Outlet />;
}

function PublicOnlyRoute() {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">Checking authentication...</p>;
    }

    if (user) {
        return <Navigate replace to="/profile" />;
    }

    return <Outlet />;
}

export function AppRoutes() {
    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route index element={<HomePage />} />
                <Route element={<PublicOnlyRoute />}>
                    <Route element={<AuthPage />} path="register" />
                    <Route element={<LoginPage />} path="login" />
                </Route>
                <Route element={<ProtectedRoute />}>
                    <Route element={<ProfilePage />} path="profile" />
                    <Route element={<TopicsPage />} path="topics" />
                    <Route element={<PapersPage />} path="papers" />
                    <Route element={<PaperDetailPage />} path="papers/:paperId" />
                    <Route element={<FavoritesPage />} path="favorites" />
                </Route>
                <Route element={<Navigate replace to="/" />} path="*" />
            </Route>
        </Routes>
    );
}