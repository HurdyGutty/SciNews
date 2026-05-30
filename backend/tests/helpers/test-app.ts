import request from 'supertest';
import jwt from 'jsonwebtoken';

import { createApp } from '../../src/app.js';
import type { AuthenticatedUser } from '../../src/middleware/auth.middleware.js';
import { prisma } from '../../src/models/prisma.js';

export function createTestApp() {
    return createApp();
}

export function api() {
    return request(createTestApp());
}

export function createAuthToken(user: AuthenticatedUser): string {
    return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET ?? 'test-secret', { expiresIn: '1h' });
}

export async function cleanupDatabase() {
    await prisma.favorite.deleteMany();
    await prisma.paperTopic.deleteMany();
    await prisma.userTopic.deleteMany();
    await prisma.paper.deleteMany();
    await prisma.topic.deleteMany();
    await prisma.user.deleteMany();
}

export { prisma };
