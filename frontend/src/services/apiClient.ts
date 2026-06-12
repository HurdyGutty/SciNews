export type ApiSuccess<T> = {
    success: true;
    data: T;
};

export type ApiFailure = {
    success: false;
    error: {
        code: string;
        message: string;
        details?: unknown;
    };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export class ApiClientError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details?: unknown;

    constructor(status: number, failure: ApiFailure) {
        super(failure.error.message);
        this.name = 'ApiClientError';
        this.status = status;
        this.code = failure.error.code;
        this.details = failure.error.details;
    }
}

export type ApiClientOptions = {
    baseUrl?: string;
    getToken?: () => string | null | undefined;
};

const AUTH_TOKEN_KEY = 'scinews.authToken';
const LOGIN_PATH = '/login';

export class ApiClient {
    private readonly baseUrl: string;
    private readonly getToken?: () => string | null | undefined;

    constructor(options: ApiClientOptions = {}) {
        this.baseUrl = options.baseUrl ?? import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api';
        this.getToken = options.getToken;
    }

    get<T>(path: string, init?: RequestInit): Promise<T> {
        return this.request<T>(path, { ...init, method: 'GET' });
    }

    post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
        return this.request<T>(path, { ...init, method: 'POST', body: JSON.stringify(body ?? {}) });
    }

    patch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
        return this.request<T>(path, { ...init, method: 'PATCH', body: JSON.stringify(body ?? {}) });
    }

    delete<T>(path: string, init?: RequestInit): Promise<T> {
        return this.request<T>(path, { ...init, method: 'DELETE' });
    }

    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const token = this.getToken?.();
        const response = await fetch(`${this.baseUrl}${path}`, {
            ...init,
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...init.headers
            }
        });

        const responseText = await response.text();
        const payload = responseText ? JSON.parse(responseText) as ApiResponse<T> | T : undefined;

        if (response.status === 401 && token) {
            redirectToLoginAfterExpiredToken();
        }

        if (!response.ok) {
            throw new ApiClientError(response.status, payload as ApiFailure);
        }

        if (response.status === 204 || payload === undefined) {
            return undefined as T;
        }

        if (isApiFailure(payload)) {
            throw new ApiClientError(response.status, payload);
        }

        if (isApiSuccess<T>(payload)) {
            return payload.data;
        }

        return payload as T;
    }
}

function isApiSuccess<T>(payload: ApiResponse<T> | T): payload is ApiSuccess<T> {
    return typeof payload === 'object' && payload !== null && 'success' in payload && payload.success === true;
}

function isApiFailure<T>(payload: ApiResponse<T> | T): payload is ApiFailure {
    return typeof payload === 'object' && payload !== null && 'success' in payload && payload.success === false;
}

export const apiClient = new ApiClient({
    getToken: () => localStorage.getItem(AUTH_TOKEN_KEY)
});

function redirectToLoginAfterExpiredToken() {
    localStorage.removeItem(AUTH_TOKEN_KEY);

    if (window.location.pathname !== LOGIN_PATH) {
        window.location.replace(LOGIN_PATH);
    }
}