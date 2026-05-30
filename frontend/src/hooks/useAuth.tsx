import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as authApi from '../services/authApi';
import type { LoginInput, RegisterInput, UserProfile } from '../services/authApi';

const TOKEN_KEY = 'scinews.authToken';

type AuthContextValue = {
    user: UserProfile | null;
    token: string | null;
    isLoading: boolean;
    register: (input: RegisterInput) => Promise<void>;
    login: (input: LoginInput) => Promise<void>;
    logout: () => void;
    refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
    const [user, setUser] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(Boolean(token));

    const persistToken = useCallback((nextToken: string | null) => {
        setToken(nextToken);
        if (nextToken) {
            localStorage.setItem(TOKEN_KEY, nextToken);
        } else {
            localStorage.removeItem(TOKEN_KEY);
        }
    }, []);

    const refreshUser = useCallback(async () => {
        if (!localStorage.getItem(TOKEN_KEY)) {
            setUser(null);
            return;
        }

        const response = await authApi.getCurrentUser();
        setUser(response.user);
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadUser() {
            try {
                await refreshUser();
            } catch {
                persistToken(null);
                if (!cancelled) {
                    setUser(null);
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        void loadUser();

        return () => {
            cancelled = true;
        };
    }, [persistToken, refreshUser]);

    const register = useCallback(
        async (input: RegisterInput) => {
            const response = await authApi.register(input);
            persistToken(response.accessToken);
            setUser(response.user);
        },
        [persistToken]
    );

    const login = useCallback(
        async (input: LoginInput) => {
            const response = await authApi.login(input);
            persistToken(response.accessToken);
            setUser(response.user);
        },
        [persistToken]
    );

    const logout = useCallback(() => {
        persistToken(null);
        setUser(null);
    }, [persistToken]);

    const value = useMemo(
        () => ({ user, token, isLoading, register, login, logout, refreshUser }),
        [user, token, isLoading, register, login, logout, refreshUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
}