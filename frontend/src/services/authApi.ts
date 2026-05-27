import { apiClient } from './apiClient';

export type UserProfile = {
    id: string;
    username: string;
    email: string;
    role: 'USER' | 'ADMIN';
    createdAt: string;
    updatedAt: string;
};

export type RegisterInput = {
    username: string;
    email: string;
    password: string;
};

export type LoginInput = {
    identifier: string;
    password: string;
};

export type AuthResponse = {
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
    user: UserProfile;
};

export function register(input: RegisterInput): Promise<{ user: UserProfile }> {
    return apiClient.post('/auth/register', input);
}

export function login(input: LoginInput): Promise<AuthResponse> {
    return apiClient.post('/auth/login', input);
}

export function getCurrentUser(): Promise<{ user: UserProfile }> {
    return apiClient.get('/auth/me');
}