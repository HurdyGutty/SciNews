import { Prisma, type Topic } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { topicBodySchema, type TopicBodyInput } from '../validators/topic.schema.js';
import { ConflictError, NotFoundError, ValidationServiceError } from './errors.js';

export type TopicDto = Topic & {
    isSubscribed: boolean;
};

type TopicWithCurrentUserSubscription = Topic & {
    users?: Array<{ userId: string }>;
};

export class TopicService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async listTopics(userId: string, subscribedOnly = false): Promise<TopicDto[]> {
        const topics = await this.db.topic.findMany({
            ...(subscribedOnly
                ? {
                    where: {
                        users: {
                            some: { userId }
                        }
                    }
                }
                : {}),
            include: {
                users: {
                    where: { userId },
                    select: { userId: true }
                }
            },
            orderBy: { name: 'asc' }
        });

        return topics.map((topic) => this.toTopicDto(topic));
    }

    async createTopic(userId: string, input: TopicBodyInput): Promise<TopicDto> {
        const parsed = topicBodySchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const normalizedName = normalizeTopicName(parsed.data.name);
        const existing = await this.db.topic.findUnique({ where: { normalizedName } });
        if (existing) {
            throw new ConflictError('Topic already exists.');
        }

        let topic: Topic;
        try {
            topic = await this.db.topic.create({
                data: {
                    name: parsed.data.name,
                    normalizedName
                }
            });
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Topic already exists.');
            }

            throw error;
        }

        return { ...topic, isSubscribed: await this.isSubscribed(userId, topic.id) };
    }

    async updateTopic(userId: string, topicId: string, input: TopicBodyInput): Promise<TopicDto> {
        const parsed = topicBodySchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const existing = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!existing) {
            throw new NotFoundError('Topic not found.');
        }

        const normalizedName = normalizeTopicName(parsed.data.name);
        const duplicate = await this.db.topic.findUnique({ where: { normalizedName } });
        if (duplicate && duplicate.id !== topicId) {
            throw new ConflictError('Topic already exists.');
        }

        let topic: Topic;
        try {
            topic = await this.db.topic.update({
                where: { id: topicId },
                data: {
                    name: parsed.data.name,
                    normalizedName
                }
            });
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Topic already exists.');
            }

            throw error;
        }

        return { ...topic, isSubscribed: await this.isSubscribed(userId, topic.id) };
    }

    async deleteTopic(topicId: string): Promise<void> {
        const existing = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!existing) {
            throw new NotFoundError('Topic not found.');
        }

        await this.db.topic.delete({ where: { id: topicId } });
    }

    async subscribe(userId: string, topicId: string): Promise<{ topicId: string; subscribed: true }> {
        await this.ensureTopicExists(topicId);
        await this.db.userTopic.upsert({
            where: { userId_topicId: { userId, topicId } },
            create: { userId, topicId },
            update: {}
        });

        return { topicId, subscribed: true };
    }

    async unsubscribe(userId: string, topicId: string): Promise<{ topicId: string; subscribed: false }> {
        await this.ensureTopicExists(topicId);
        await this.db.userTopic.deleteMany({ where: { userId, topicId } });

        return { topicId, subscribed: false };
    }

    private async ensureTopicExists(topicId: string): Promise<Topic> {
        const topic = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!topic) {
            throw new NotFoundError('Topic not found.');
        }

        return topic;
    }

    private async isSubscribed(userId: string, topicId: string): Promise<boolean> {
        const subscription = await this.db.userTopic.findUnique({ where: { userId_topicId: { userId, topicId } } });
        return Boolean(subscription);
    }

    private toTopicDto(topic: TopicWithCurrentUserSubscription): TopicDto {
        const { users: _users, ...topicFields } = topic;
        return {
            ...topicFields,
            isSubscribed: Boolean(topic.users?.length)
        };
    }
}

export function normalizeTopicName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export const topicService = new TopicService();