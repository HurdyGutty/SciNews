import type { Response } from 'express';

export type ApiSuccess<T> = {
    success: true;
    data: T;
};

export type ApiError = {
    success: false;
    error: {
        code: string;
        message: string;
        details?: unknown;
    };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
    res.status(statusCode).json({ success: true, data } satisfies ApiSuccess<T>);
}
