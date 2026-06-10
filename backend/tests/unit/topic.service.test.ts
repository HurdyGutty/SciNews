import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../src/services/errors.js';
import { normalizeTopicName, TopicService } from '../../src/services/topic.service.js';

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

type MockCategory = {
    code: string;
    label: string;
    group: string | null;
};

const now = new Date('2026-05-27T00:00:00.000Z');
const categories: MockCategory[] = [
    { code: 'cs.AI', label: 'Artificial Intelligence', group: 'Computer Science' },
    { code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' }
];

function createMockDb() {
    const topics: MockTopic[] = [];
    const subscriptions = new Set<string>();

    function toTopicResult(topic: MockTopic, include?: { users?: { where?: { userId: string } }; categories?: unknown }) {
        return {
            ...topic,
            ...(include?.users
                ? { users: subscriptions.has(`${include.users.where?.userId}:` + topic.id) ? [{ userId: include.users.where?.userId }] : [] }
                : {}),
            ...(include?.categories
                ? { categories: topic.categoryCodes.map((categoryCode) => ({ category: categories.find((category) => category.code === categoryCode)! })) }
                : {})
        };
    }

    return {
        topics,
        subscriptions,
        db: {
            topic: {
                findMany: vi.fn(async ({ where, include }: { where?: { AND?: Array<{ users?: { some?: { userId: string } }; visibility?: MockTopic['visibility'] }> }; include?: { users?: { where?: { userId: string } }; categories?: unknown } } = {}) => {
                    let filtered = [...topics];
                    for (const clause of where?.AND ?? []) {
                        if (clause.users?.some?.userId) {
                            filtered = filtered.filter((topic) => subscriptions.has(`${clause.users!.some!.userId}:${topic.id}`));
                        }

                        if (clause.visibility) {
                            filtered = filtered.filter((topic) => topic.visibility === clause.visibility);
                        }
                    }

                    return filtered
                        .sort((left, right) => left.name.localeCompare(right.name))
                        .map((topic) => toTopicResult(topic, include));
                }),
                findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
                    if (where.id) {
                        return topics.find((topic) => topic.id === where.id) ?? null;
                    }

                    return null;
                }),
                findFirst: vi.fn(async ({ where }: { where: { normalizedName: string; visibility: MockTopic['visibility']; createdByUserId: string | null } }) => {
                    return topics.find((topic) => topic.normalizedName === where.normalizedName && topic.visibility === where.visibility && topic.createdByUserId === where.createdByUserId) ?? null;
                }),
                create: vi.fn(async ({ data, include }: { data: { name: string; normalizedName: string; query: string; visibility: MockTopic['visibility']; createdByUserId: string | null; categories: { create: Array<{ categoryCode: string }> }; users?: { create: { userId: string } } }; include?: { users?: { where?: { userId: string } }; categories?: unknown } }) => {
                    const topic: MockTopic = {
                        id: `topic-${topics.length + 1}`,
                        name: data.name,
                        normalizedName: data.normalizedName,
                        query: data.query,
                        visibility: data.visibility,
                        createdByUserId: data.createdByUserId,
                        categoryCodes: data.categories.create.map((category) => category.categoryCode),
                        createdAt: now,
                        updatedAt: now
                    };
                    topics.push(topic);
                    if (data.users?.create) {
                        subscriptions.add(`${data.users.create.userId}:${topic.id}`);
                    }
                    return toTopicResult(topic, include);
                }),
                update: vi.fn(async ({ where, data, include }: { where: { id: string }; data: { name: string; normalizedName: string; query: string; categories?: { create: Array<{ categoryCode: string }> } }; include?: { users?: { where?: { userId: string } }; categories?: unknown } }) => {
                    const topic = topics.find((item) => item.id === where.id)!;
                    Object.assign(topic, {
                        name: data.name,
                        normalizedName: data.normalizedName,
                        query: data.query,
                        categoryCodes: data.categories?.create.map((category) => category.categoryCode) ?? topic.categoryCodes,
                        updatedAt: now
                    });
                    return toTopicResult(topic, include);
                }),
                delete: vi.fn(async ({ where }: { where: { id: string } }) => {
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
                deleteMany: vi.fn(async ({ where }: { where: { topicId: string } }) => {
                    const topic = topics.find((item) => item.id === where.topicId);
                    const count = topic?.categoryCodes.length ?? 0;
                    if (topic) {
                        topic.categoryCodes = [];
                    }
                    return { count };
                })
            },
            arxivCategory: {
                findMany: vi.fn(async ({ where }: { where: { code: { in: string[] } } }) => {
                    return categories.filter((category) => where.code.in.includes(category.code));
                })
            },
            userTopic: {
                findUnique: vi.fn(async ({ where }: { where: { userId_topicId: { userId: string; topicId: string } } }) => {
                    const { userId, topicId } = where.userId_topicId;
                    return subscriptions.has(`${userId}:${topicId}`) ? { userId, topicId, createdAt: now } : null;
                }),
                upsert: vi.fn(async ({ where, create }: { where: { userId_topicId: { userId: string; topicId: string } }; create: { userId: string; topicId: string } }) => {
                    const { userId, topicId } = where.userId_topicId;
                    subscriptions.add(`${userId}:${topicId}`);
                    return { ...create, createdAt: now };
                }),
                deleteMany: vi.fn(async ({ where }: { where: { userId: string; topicId: string } }) => {
                    const deleted = subscriptions.delete(`${where.userId}:${where.topicId}`);
                    return { count: deleted ? 1 : 0 };
                })
            }
        }
    };
}

describe('TopicService', () => {
    let mock: ReturnType<typeof createMockDb>;
    let service: TopicService;

    beforeEach(() => {
        mock = createMockDb();
        service = new TopicService(mock.db as never);
    });

    it('normalizes topic names for duplicate prevention', () => {
        expect(normalizeTopicName(' AI ')).toBe('ai');
        expect(normalizeTopicName('Machine   Learning')).toBe('machine learning');
        expect(normalizeTopicName('Ai')).toBe('ai');
    });

    it('creates topics with trimmed names and normalized unique keys', async () => {
        const topic = await service.createTopic('user-1', { name: ' Machine Learning ', categoryCodes: ['cs.LG'] });

        expect(topic).toMatchObject({
            name: 'Machine Learning',
            normalizedName: 'machine learning',
            query: 'Machine Learning',
            visibility: 'USER_PRIVATE',
            createdByUserId: 'user-1',
            categories: [{ code: 'cs.LG' }],
            isSubscribed: true
        });
    });

    it('rejects duplicate normalized topic names', async () => {
        await service.createTopic('user-1', { name: 'AI', categoryCodes: ['cs.AI'] });

        await expect(service.createTopic('user-1', { name: ' ai ', categoryCodes: ['cs.AI'] })).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps create unique constraint races to duplicate topic conflicts', async () => {
        mock.db.topic.create.mockRejectedValueOnce(createUniqueConstraintError());

        await expect(service.createTopic('user-1', { name: 'AI', categoryCodes: ['cs.AI'] })).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps update unique constraint races to duplicate topic conflicts', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI', categoryCodes: ['cs.AI'] });
        mock.db.topic.update.mockRejectedValueOnce(createUniqueConstraintError());

        await expect(service.updateTopic('user-1', 'USER', topic.id, { name: 'AI Agents', categoryCodes: ['cs.AI'] })).rejects.toBeInstanceOf(ConflictError);
    });

    it('subscribes idempotently without duplicate records', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI Agents', categoryCodes: ['cs.AI'] });

        await service.subscribe('user-1', topic.id);
        await service.subscribe('user-1', topic.id);

        expect(mock.subscriptions.size).toBe(1);
    });

    it('unsubscribes idempotently', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI Agents', categoryCodes: ['cs.AI'] });

        await service.unsubscribe('user-1', topic.id);
        const result = await service.unsubscribe('user-1', topic.id);

        expect(result).toEqual({ topicId: topic.id, subscribed: false });
        expect(mock.subscriptions.size).toBe(0);
    });

    it('deletes existing topics and rejects missing topics', async () => {
        const topic = await service.createTopic('user-1', { name: 'Stock Prediction', categoryCodes: ['cs.LG'] });
        await service.subscribe('user-1', topic.id);

        await service.deleteTopic('user-1', 'USER', topic.id);

        expect(mock.topics).toHaveLength(0);
        expect(mock.subscriptions.size).toBe(0);
        await expect(service.deleteTopic('user-1', 'USER', topic.id)).rejects.toBeInstanceOf(NotFoundError);
    });
});

function createUniqueConstraintError() {
    return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.22.0'
    });
}