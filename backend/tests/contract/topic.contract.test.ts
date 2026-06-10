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

type MockCategory = {
    code: string;
    label: string;
    group: string | null;
};

type MockTopic = {
    id: string;
    name: string;
    normalizedName: string;
    query: string;
    visibility: 'CURATED' | 'USER_PRIVATE';
    createdByUserId: string | null;
    categoryCodes: string[];
    createdAt: Date;
    updatedAt: Date;
};

type MockTopicOrClause = {
    createdByUserId?: string | null;
};

type MockTopicCategoryCreate = {
    categoryCode: string;
};

const now = new Date('2026-05-27T00:00:00.000Z');
const users: MockUser[] = [];
const topics: MockTopic[] = [];
const subscriptions = new Set<string>();
const categories: MockCategory[] = [
    { code: 'cs.AI', label: 'Artificial Intelligence', group: 'Computer Science' },
    { code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' }
];

function toTopicResult(topic: MockTopic, include?: { users?: { where?: { userId: string } } | false; categories?: unknown }) {
    return {
        ...topic,
        ...(include?.users ? { users: subscriptions.has(`${include.users.where?.userId}:${topic.id}`) ? [{ userId: include.users.where?.userId }] : [] } : {}),
        ...(include?.categories ? { categories: topic.categoryCodes.map((categoryCode) => ({ category: categories.find((category) => category.code === categoryCode)! })) } : {})
    };
}

vi.mock('../../src/models/prisma.js', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(async ({ where }) => users.find((user) => user.id === where.id) ?? null)
        },
        arxivCategory: {
            findMany: vi.fn(async ({ where } = {}) => {
                if (where?.code?.in) {
                    return categories.filter((category) => where.code.in.includes(category.code));
                }

                return [...categories].sort((left, right) => left.code.localeCompare(right.code));
            })
        },
        topic: {
            findMany: vi.fn(async ({ where, include } = {}) => {
                let filtered = [...topics];
                for (const clause of where?.AND ?? []) {
                    if (clause.OR) {
                        const ownerClause = clause.OR.find((item: MockTopicOrClause) => item.createdByUserId !== undefined);
                        const ownerUserId = ownerClause?.createdByUserId;
                        filtered = filtered.filter((topic) => topic.visibility === 'CURATED' || topic.createdByUserId === ownerUserId);
                    }

                    if (clause.users?.some?.userId) {
                        filtered = filtered.filter((topic) => subscriptions.has(`${clause.users.some.userId}:${topic.id}`));
                    }

                    if (clause.visibility) {
                        filtered = filtered.filter((topic) => topic.visibility === clause.visibility);
                    }
                }

                return filtered.sort((left, right) => left.name.localeCompare(right.name)).map((topic) => toTopicResult(topic, include));
            }),
            findUnique: vi.fn(async ({ where }) => topics.find((topic) => topic.id === where.id) ?? null),
            findFirst: vi.fn(async ({ where }) => topics.find((topic) => topic.normalizedName === where.normalizedName && topic.visibility === where.visibility && topic.createdByUserId === where.createdByUserId) ?? null),
            create: vi.fn(async ({ data, include }) => {
                const topic: MockTopic = {
                    id: `topic-${topics.length + 1}`,
                    name: data.name,
                    normalizedName: data.normalizedName,
                    query: data.query,
                    visibility: data.visibility,
                    createdByUserId: data.createdByUserId,
                    categoryCodes: data.categories.create.map((category: MockTopicCategoryCreate) => category.categoryCode),
                    createdAt: now,
                    updatedAt: now
                };
                topics.push(topic);
                if (data.users?.create) {
                    subscriptions.add(`${data.users.create.userId}:${topic.id}`);
                }

                return toTopicResult(topic, include);
            }),
            update: vi.fn(async ({ where, data, include }) => {
                const topic = topics.find((item) => item.id === where.id)!;
                Object.assign(topic, {
                    name: data.name,
                    normalizedName: data.normalizedName,
                    query: data.query,
                    categoryCodes: data.categories?.create.map((category: MockTopicCategoryCreate) => category.categoryCode) ?? topic.categoryCodes,
                    updatedAt: now
                });

                return toTopicResult(topic, include);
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
        topicCategory: {
            deleteMany: vi.fn(async ({ where }) => {
                const topic = topics.find((item) => item.id === where.topicId);
                const count = topic?.categoryCodes.length ?? 0;
                if (topic) {
                    topic.categoryCodes = [];
                }
                return { count };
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

function authHeader(userId = 'user-1', role: 'USER' | 'ADMIN' = 'USER') {
    const token = jwt.sign({ sub: userId, role }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    return `Bearer ${token}`;
}

describe('topic API contract', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'topic-contract-test-secret';
        users.length = 0;
        topics.length = 0;
        subscriptions.clear();
        users.push(
            {
                id: 'user-1',
                username: 'alice',
                email: 'alice@example.com',
                passwordHash: 'hash',
                role: 'USER',
                createdAt: now,
                updatedAt: now
            },
            {
                id: 'admin-1',
                username: 'admin',
                email: 'admin@example.com',
                passwordHash: 'hash',
                role: 'ADMIN',
                createdAt: now,
                updatedAt: now
            }
        );
    });

    it('rejects topic endpoints without authentication', async () => {
        const response = await api().get('/api/topics');

        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('lists allowed arXiv categories for authenticated users', async () => {
        const response = await api().get('/api/arxiv-categories').set('Authorization', authHeader());

        expect(response.status).toBe(200);
        expect(response.body.categories).toContainEqual({ code: 'cs.AI', label: 'Artificial Intelligence', group: 'Computer Science' });
    });

    it('creates, lists, updates, subscribes, unsubscribes, and deletes category-aware private topics', async () => {
        const created = await api()
            .post('/api/topics')
            .set('Authorization', authHeader())
            .send({ name: ' Machine Learning ', query: 'machine learning', categoryCodes: ['cs.LG'] });

        expect(created.status).toBe(201);
        expect(created.body.topic).toMatchObject({
            id: 'topic-1',
            name: 'Machine Learning',
            normalizedName: 'machine learning',
            query: 'machine learning',
            visibility: 'USER_PRIVATE',
            createdByUserId: 'user-1',
            isSubscribed: true,
            categories: [{ code: 'cs.LG' }]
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

        const updated = await api()
            .patch('/api/topics/topic-1')
            .set('Authorization', authHeader())
            .send({ name: 'AI Agents', query: 'AI agents', categoryCodes: ['cs.AI', 'cs.LG'] });
        expect(updated.status).toBe(200);
        expect(updated.body.topic).toMatchObject({ name: 'AI Agents', normalizedName: 'ai agents', query: 'AI agents', isSubscribed: true });
        expect(updated.body.topic.categories).toEqual([{ code: 'cs.AI', label: 'Artificial Intelligence', group: 'Computer Science' }, { code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' }]);

        const unsubscribed = await api().delete('/api/topics/topic-1/subscribe').set('Authorization', authHeader());
        expect(unsubscribed.status).toBe(200);
        expect(unsubscribed.body).toEqual({ topicId: 'topic-1', subscribed: false });

        const deleted = await api().delete('/api/topics/topic-1').set('Authorization', authHeader());
        expect(deleted.status).toBe(204);
        expect(topics).toHaveLength(0);
    });

    it('allows only admins to create curated topics', async () => {
        const forbidden = await api()
            .post('/api/topics/curated')
            .set('Authorization', authHeader())
            .send({ name: 'Artificial Intelligence', query: 'AI', categoryCodes: ['cs.AI'] });
        expect(forbidden.status).toBe(403);

        const created = await api()
            .post('/api/topics/curated')
            .set('Authorization', authHeader('admin-1', 'ADMIN'))
            .send({ name: 'Artificial Intelligence', query: 'AI', categoryCodes: ['cs.AI'] });

        expect(created.status).toBe(201);
        expect(created.body.topic).toMatchObject({ visibility: 'CURATED', createdByUserId: null, categories: [{ code: 'cs.AI' }] });
    });

    it('rejects duplicate normalized private topic names with conflict', async () => {
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'AI', categoryCodes: ['cs.AI'] });

        const response = await api().post('/api/topics').set('Authorization', authHeader()).send({ name: ' ai ', categoryCodes: ['cs.AI'] });

        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('CONFLICT');
    });

    it('treats subscribedOnly=false as an unfiltered accessible topic list', async () => {
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'Machine Learning', categoryCodes: ['cs.LG'] });
        await api().post('/api/topics').set('Authorization', authHeader()).send({ name: 'AI Agents', categoryCodes: ['cs.AI'] });
        await api().delete('/api/topics/topic-2/subscribe').set('Authorization', authHeader());

        const unfiltered = await api().get('/api/topics?subscribedOnly=false').set('Authorization', authHeader());
        const trackedOnly = await api().get('/api/topics?subscribedOnly=true').set('Authorization', authHeader());

        expect(unfiltered.status).toBe(200);
        expect(unfiltered.body.topics).toHaveLength(2);
        expect(trackedOnly.status).toBe(200);
        expect(trackedOnly.body.topics).toHaveLength(1);
        expect(trackedOnly.body.topics[0]).toMatchObject({ id: 'topic-1', isSubscribed: true });
    });
});