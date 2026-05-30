import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../src/services/errors.js';
import { normalizeTopicName, TopicService } from '../../src/services/topic.service.js';

type MockTopic = {
    id: string;
    name: string;
    normalizedName: string;
    createdAt: Date;
    updatedAt: Date;
};

const now = new Date('2026-05-27T00:00:00.000Z');

function createMockDb() {
    const topics: MockTopic[] = [];
    const subscriptions = new Set<string>();

    return {
        topics,
        subscriptions,
        db: {
            topic: {
                findMany: vi.fn(async ({ where, include }: { where?: { users?: { some?: { userId: string } } }; include?: unknown } = {}) => {
                    const userId = where?.users?.some?.userId;
                    const filtered = userId ? topics.filter((topic) => subscriptions.has(`${userId}:${topic.id}`)) : [...topics];

                    return filtered
                        .sort((left, right) => left.name.localeCompare(right.name))
                        .map((topic) => ({
                            ...topic,
                            ...(include ? { users: subscriptions.has(`user-1:${topic.id}`) ? [{ userId: 'user-1' }] : [] } : {})
                        }));
                }),
                findUnique: vi.fn(async ({ where }: { where: { id?: string; normalizedName?: string } }) => {
                    if (where.id) {
                        return topics.find((topic) => topic.id === where.id) ?? null;
                    }

                    if (where.normalizedName) {
                        return topics.find((topic) => topic.normalizedName === where.normalizedName) ?? null;
                    }

                    return null;
                }),
                create: vi.fn(async ({ data }: { data: { name: string; normalizedName: string } }) => {
                    const topic = { id: `topic-${topics.length + 1}`, ...data, createdAt: now, updatedAt: now };
                    topics.push(topic);
                    return topic;
                }),
                update: vi.fn(async ({ where, data }: { where: { id: string }; data: { name: string; normalizedName: string } }) => {
                    const topic = topics.find((item) => item.id === where.id)!;
                    Object.assign(topic, data, { updatedAt: now });
                    return topic;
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
        const topic = await service.createTopic('user-1', { name: ' Machine Learning ' });

        expect(topic).toMatchObject({ name: 'Machine Learning', normalizedName: 'machine learning', isSubscribed: false });
    });

    it('rejects duplicate normalized topic names', async () => {
        await service.createTopic('user-1', { name: 'AI' });

        await expect(service.createTopic('user-1', { name: ' ai ' })).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps create unique constraint races to duplicate topic conflicts', async () => {
        mock.db.topic.create.mockRejectedValueOnce(createUniqueConstraintError());

        await expect(service.createTopic('user-1', { name: 'AI' })).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps update unique constraint races to duplicate topic conflicts', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI' });
        mock.db.topic.update.mockRejectedValueOnce(createUniqueConstraintError());

        await expect(service.updateTopic('user-1', topic.id, { name: 'AI Agents' })).rejects.toBeInstanceOf(ConflictError);
    });

    it('subscribes idempotently without duplicate records', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI Agents' });

        await service.subscribe('user-1', topic.id);
        await service.subscribe('user-1', topic.id);

        expect(mock.subscriptions.size).toBe(1);
    });

    it('unsubscribes idempotently', async () => {
        const topic = await service.createTopic('user-1', { name: 'AI Agents' });

        await service.unsubscribe('user-1', topic.id);
        const result = await service.unsubscribe('user-1', topic.id);

        expect(result).toEqual({ topicId: topic.id, subscribed: false });
        expect(mock.subscriptions.size).toBe(0);
    });

    it('deletes existing topics and rejects missing topics', async () => {
        const topic = await service.createTopic('user-1', { name: 'Stock Prediction' });
        await service.subscribe('user-1', topic.id);

        await service.deleteTopic(topic.id);

        expect(mock.topics).toHaveLength(0);
        expect(mock.subscriptions.size).toBe(0);
        await expect(service.deleteTopic(topic.id)).rejects.toBeInstanceOf(NotFoundError);
    });
});

function createUniqueConstraintError() {
    return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.22.0'
    });
}