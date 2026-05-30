import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type MockUser = {
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    role: 'USER' | 'ADMIN';
    createdAt: Date;
    updatedAt: Date;
};

type MockTopic = {
    id: string;
    name: string;
    normalizedName: string;
    createdAt: Date;
    updatedAt: Date;
};

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const topics: MockTopic[] = [];
const subscriptions = new Set<string>();

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        },
        topic: {
            findMany: vi.fn(async ({ where, include } = {}) => {
                const subscribedUserId = where?.users?.some?.userId;
                const filtered = subscribedUserId
                    ? topics.filter((topic) => subscriptions.has(`${subscribedUserId}:${topic.id}`))
                    : [...topics];

                return filtered
                    .sort((left, right) => left.name.localeCompare(right.name))
                    .map((topic) => ({
                        ...topic,
                        ...(include ? { users: subscriptions.has(`user-1:${topic.id}`) ? [{ userId: 'user-1' }] : [] } : {})
                    }));
            }),
            findUnique: vi.fn(async ({ where }) => {
                if (where.id) {
                    return topics.find((topic) => topic.id === where.id) ?? null;
                }

                if (where.normalizedName) {
                    return topics.find((topic) => topic.normalizedName === where.normalizedName) ?? null;
                }

                return null;
            }),
            create: vi.fn(async ({ data }) => {
                const topic: MockTopic = {
                    id: `topic-${topics.length + 1}`,
                    name: data.name,
                    normalizedName: data.normalizedName,
                    createdAt: now,
                    updatedAt: now
                };
                topics.push(topic);
                return topic;
            }),
            update: vi.fn(async ({ where, data }) => {
                const topic = topics.find((item) => item.id === where.id)!;
                Object.assign(topic, data, { updatedAt: now });
                return topic;
            }),
            delete: vi.fn(async ({ where }) => {
                const index = topics.findIndex((topic) => topic.id === where.id);
                const [deleted] = topics.splice(index, 1);
                for (const key of [...subscriptions]) {
                    if (key.endsWith(`:${where.id}`)) {
                        subscriptions.delete(key);
                    }
                }
                return deleted;
            })
        },
        userTopic: {
            findUnique: vi.fn(async ({ where }) => {
                const { userId, topicId } = where.userId_topicId;
                return subscriptions.has(`${userId}:${topicId}`) ? { userId, topicId, createdAt: now } : null;
            }),
            upsert: vi.fn(async ({ where, create }) => {
                const { userId, topicId } = where.userId_topicId;
                subscriptions.add(`${userId}:${topicId}`);
                return { ...create, createdAt: now };
            }),
            deleteMany: vi.fn(async ({ where }) => {
                const deleted = subscriptions.delete(`${where.userId}:${where.topicId}`);
                return { count: deleted ? 1 : 0 };
            })
        }
    }
}));

const { createApp } = await import('../../src/app.js');

function api() {
    return request(createApp());
}

function authHeader() {
    const token = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('topic API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'topic-contract-test-secret';
        users.length = 0;
        topics.length = 0;
        subscriptions.clear();
        users.push({
            id: 'user-1',
            username: 'alice',
            email: 'alice@example.com',
            passwordHash: 'hash',
            role: 'USER',
            createdAt: now,
            updatedAt: now
        });
    });

    it('rejects topic endpoints without authentication', async () => {
        const response = await api().get('/api/topics');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('creates, lists, updates, subscribes, unsubscribes, and deletes topics', async () => {
        const created = await api().post('/api/topics').set('Authorization', authHeader()).send({ name: ' Machine Learning ' });

        expect(created.status).toBe(201);
        expect(created.body.topic).toMatchObject({
            id: 'topic-1',
            name: 'Machine Learning',
            normalizedName: 'machine learning',
            isSubscribed: false
        });

        const subscribed = await api().post('/api/topics/topic-1/subscribe').set('Authorization', authHeader());
        const duplicateSubscribe = await api().post('/api/topics/topic-1/subscribe').set('Authorization', authHeader());

        expect(subscribed.status).toBe(200);
        expect(duplicateSubscribe.status).toBe(200);
        expect(subscriptions.size).toBe(1);

        const list = await api().get('/api/topics?subscribedOnly=true').set('Authorization', authHeader());
        expect(list.status).toBe(200);
        expect(list.body.topics).toHaveLength(1);
        expect(list.body.topics[0].isSubscribed).toBe(true);

        const updated = await api().patch('/api/topics/topic-1').set('Authorization', authHeader()).send({ name: 'AI Agents' });
        expect(updated.status).toBe(200);
        expect(updated.body.topic).toMatchObject({ name: 'AI Agents', normalizedName: 'ai agents', isSubscribed: true });

        const unsubscribed = await api().delete('/api/topics/topic-1/subscribe').set('Authorization', authHeader());
        expect(unsubscribed.status).toBe(200);
        expect(unsubscribed.body).toEqual({ topicId: 'topic-1', subscribed: false });

        const deleted = await api().delete('/api/topics/topic-1').set('Authorization', authHeader());
        expect(deleted.status).toBe(204);
        expect(topics).toHaveLength(0);
    });

    it('rejects duplicate normalized topic names with conflict', async () => {
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'AI' });

        const response = await api().post('/api/topics').set('Authorization', authHeader()).send({ name: ' ai ' });

        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('CONFLICT');
    });

    it('treats subscribedOnly=false as an unfiltered topic list', async () => {
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'Machine Learning' });
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'AI Agents' });
        await api().post('/api/topics/topic-1/subscribe').set('Authorization', authHeader());

        const unfiltered = await api().get('/api/topics?subscribedOnly=false').set('Authorization', authHeader());
        const trackedOnly = await api().get('/api/topics?subscribedOnly=true').set('Authorization', authHeader());

        expect(unfiltered.status).toBe(200);
        expect(unfiltered.body.topics).toHaveLength(2);
        expect(trackedOnly.status).toBe(200);
        expect(trackedOnly.body.topics).toHaveLength(1);
        expect(trackedOnly.body.topics[0]).toMatchObject({ id: 'topic-1', isSubscribed: true });
    });
});