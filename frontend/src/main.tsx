import React from 'react';
import ReactDOM from 'react-dom/client';

import { AuthProvider } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { TopicsPage } from './pages/TopicsPage';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <AuthProvider>
            <div className="min-h-screen bg-slate-950 text-slate-100">
                <main className="mx-auto max-w-6xl px-6 py-10">
                    <header className="mb-8">
                        <h1 className="text-3xl font-bold">SciNews</h1>
                        <p className="mt-3 text-slate-300">Register, log in, and manage followed research topics.</p>
                    </header>
                    <div className="grid gap-6 lg:grid-cols-3">
                        <RegisterPage />
                        <LoginPage />
                        <ProfilePage />
                        <TopicsPage />
                    </div>
                </main>
            </div>
        </AuthProvider>
    </React.StrictMode>
);