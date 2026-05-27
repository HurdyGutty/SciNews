import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';

import { prisma } from '../models/prisma.js';
import { AuthenticationError, AuthorizationError } from '../services/errors.js';

export type AuthenticatedUser = {
    id: string;
    role: 'USER' | 'ADMIN';
};

declare module 'express-serve-static-core' {
    interface Request {
        user?: AuthenticatedUser;
    }
}

type JwtPayload = {
    sub?: string;
    role?: AuthenticatedUser['role'];
};

export const requireAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
    try {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            throw new AuthenticationError();
        }

        const payload = jwt.verify(token, getJwtSecret()) as JwtPayload;
        if (!payload.sub) {
            throw new AuthenticationError('Invalid authentication token.');
        }

        const user = await prisma.user.findUnique({ where: { id: payload.sub } });
        if (!user) {
            throw new AuthenticationError('Invalid authentication token.');
        }

        req.user = { id: user.id, role: user.role };
        next();
    } catch (error) {
        if (error instanceof AuthenticationError) {
            next(error);
            return;
        }

        next(new AuthenticationError('Invalid authentication token.'));
    }
};

function extractBearerToken(header: string | undefined): string | null {
    if (!header?.startsWith('Bearer ')) {
        return null;
    }

    return header.slice('Bearer '.length).trim() || null;
}

function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is required.');
    }
    return secret;
}

export function requireRole(role: AuthenticatedUser['role']): RequestHandler {
    return (req, _res, next) => {
        if (!req.user) {
            next(new AuthenticationError());
            return;
        }

        if (req.user.role !== role) {
            next(new AuthorizationError());
            return;
        }

        next();
    };
}
