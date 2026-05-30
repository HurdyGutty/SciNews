import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { ServiceError } from '../services/errors.js';

export const errorMiddleware: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ServiceError) {
        res.status(error.statusCode).json({
            success: false,
            error: {
                code: error.code,
                message: error.message,
                ...(error.details === undefined ? {} : { details: error.details })
            }
        });
        return;
    }

    if (error instanceof ZodError) {
        res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Validation failed',
                details: error.flatten()
            }
        });
        return;
    }

    console.error(error);

    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_ERROR',
            message: 'Internal server error'
        }
    });
};
