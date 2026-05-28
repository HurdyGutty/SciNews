export type ServiceErrorCode =
    | 'BAD_REQUEST'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'UPSTREAM_ERROR'
    | 'VALIDATION_ERROR'
    | 'INTERNAL_ERROR';

const statusByCode: Record<ServiceErrorCode, number> = {
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UPSTREAM_ERROR: 502,
    VALIDATION_ERROR: 400,
    INTERNAL_ERROR: 500
};

export class ServiceError extends Error {
    readonly code: ServiceErrorCode;
    readonly statusCode: number;
    readonly details?: unknown;

    constructor(code: ServiceErrorCode, message: string, details?: unknown) {
        super(message);
        this.name = 'ServiceError';
        this.code = code;
        this.statusCode = statusByCode[code];
        this.details = details;
    }
}

export class ValidationServiceError extends ServiceError {
    constructor(message = 'Validation failed', details?: unknown) {
        super('VALIDATION_ERROR', message, details);
        this.name = 'ValidationServiceError';
    }
}

export class AuthenticationError extends ServiceError {
    constructor(message = 'Authentication required') {
        super('UNAUTHORIZED', message);
        this.name = 'AuthenticationError';
    }
}

export class AuthorizationError extends ServiceError {
    constructor(message = 'Insufficient permissions') {
        super('FORBIDDEN', message);
        this.name = 'AuthorizationError';
    }
}

export class NotFoundError extends ServiceError {
    constructor(message = 'Resource not found') {
        super('NOT_FOUND', message);
        this.name = 'NotFoundError';
    }
}

export class ConflictError extends ServiceError {
    constructor(message = 'Resource conflict') {
        super('CONFLICT', message);
        this.name = 'ConflictError';
    }
}
