import { Prisma, type ArxivCategory, type Topic, type UserRole } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';
import { topicBodySchema, type TopicBodyInput, type TopicListQueryInput } from '../validators/topic.schema.js';
import { AuthorizationError, ConflictError, NotFoundError, ValidationServiceError } from './errors.js';

export type TopicDto = Topic & {
    categories: ArxivCategory[];
    isSubscribed: boolean;
};

type TopicWithCurrentUserSubscription = Topic & {
    users?: Array<{ userId: string }>;
    categories?: Array<{ category: ArxivCategory }>;
};

export class TopicService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    async listTopics(userId: string, subscribedOnly = false, visibility?: TopicListQueryInput['visibility']): Promise<TopicDto[]> {
        const topics = await this.db.topic.findMany({
            where: {
                AND: [
                    {
                        OR: [
                            { visibility: 'CURATED' },
                            { visibility: 'USER_PRIVATE', createdByUserId: userId }
                        ]
                    },
                    ...(subscribedOnly ? [{ users: { some: { userId } } }] : []),
                    ...(visibility ? [{ visibility }] : [])
                ]
            },
            include: {
                users: {
                    where: { userId },
                    select: { userId: true }
                },
                categories: {
                    include: { category: true },
                    orderBy: { categoryCode: 'asc' }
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
        const query = normalizeTopicQuery(parsed.data.query ?? parsed.data.name);
        const categoryCodes = await this.validateCategoryCodes(parsed.data.categoryCodes);
        const existing = await this.findDuplicateTopic(normalizedName, 'USER_PRIVATE', userId);
        if (existing) {
            throw new ConflictError('Topic already exists.');
        }

        let topic: TopicWithCurrentUserSubscription;
        try {
            topic = await this.db.topic.create({
                data: {
                    name: parsed.data.name,
                    normalizedName,
                    query,
                    visibility: 'USER_PRIVATE',
                    createdByUserId: userId,
                    categories: {
                        create: categoryCodes.map((categoryCode) => ({ categoryCode }))
                    },
                    users: {
                        create: { userId }
                    }
                },
                include: {
                    users: { where: { userId }, select: { userId: true } },
                    categories: { include: { category: true }, orderBy: { categoryCode: 'asc' } }
                }
            });
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Topic already exists.');
            }

            throw error;
        }

        return this.toTopicDto(topic);
    }

    async createCuratedTopic(userRole: UserRole, input: TopicBodyInput, currentUserId?: string): Promise<TopicDto> {
        if (userRole !== 'ADMIN') {
            throw new AuthorizationError('Only admins can manage curated topics.');
        }

        const parsed = topicBodySchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const normalizedName = normalizeTopicName(parsed.data.name);
        const query = normalizeTopicQuery(parsed.data.query ?? parsed.data.name);
        const categoryCodes = await this.validateCategoryCodes(parsed.data.categoryCodes);
        const existing = await this.findDuplicateTopic(normalizedName, 'CURATED', null);
        if (existing) {
            throw new ConflictError('Topic already exists.');
        }

        try {
            const topic = await this.db.topic.create({
                data: {
                    name: parsed.data.name,
                    normalizedName,
                    query,
                    visibility: 'CURATED',
                    createdByUserId: null,
                    categories: {
                        create: categoryCodes.map((categoryCode) => ({ categoryCode }))
                    }
                },
                include: {
                    users: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
                    categories: { include: { category: true }, orderBy: { categoryCode: 'asc' } }
                }
            });

            return this.toTopicDto(topic);
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Topic already exists.');
            }

            throw error;
        }
    }

    async updateTopic(userId: string, userRole: UserRole, topicId: string, input: TopicBodyInput): Promise<TopicDto> {
        const parsed = topicBodySchema.safeParse(input);
        if (!parsed.success) {
            throw new ValidationServiceError('Validation failed', parsed.error.flatten());
        }

        const existing = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!existing) {
            throw new NotFoundError('Topic not found.');
        }

        this.assertCanMutateTopic(userId, userRole, existing);

        const normalizedName = normalizeTopicName(parsed.data.name);
        const query = normalizeTopicQuery(parsed.data.query ?? parsed.data.name);
        const categoryCodes = await this.validateCategoryCodes(parsed.data.categoryCodes);
        const duplicate = await this.findDuplicateTopic(normalizedName, existing.visibility, existing.createdByUserId);
        if (duplicate && duplicate.id !== topicId) {
            throw new ConflictError('Topic already exists.');
        }

        let topic: TopicWithCurrentUserSubscription;
        try {
            await this.db.topicCategory.deleteMany({ where: { topicId } });
            topic = await this.db.topic.update({
                where: { id: topicId },
                data: {
                    name: parsed.data.name,
                    normalizedName,
                    query,
                    categories: {
                        create: categoryCodes.map((categoryCode) => ({ categoryCode }))
                    }
                },
                include: {
                    users: { where: { userId }, select: { userId: true } },
                    categories: { include: { category: true }, orderBy: { categoryCode: 'asc' } }
                }
            });
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new ConflictError('Topic already exists.');
            }

            throw error;
        }

        return this.toTopicDto(topic);
    }

    async deleteTopic(userId: string, userRole: UserRole, topicId: string): Promise<void> {
        const existing = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!existing) {
            throw new NotFoundError('Topic not found.');
        }

        this.assertCanMutateTopic(userId, userRole, existing);

        await this.db.topic.delete({ where: { id: topicId } });
    }

    async subscribe(userId: string, topicId: string): Promise<{ topicId: string; subscribed: true }> {
        await this.ensureSubscribableTopic(userId, topicId);
        await this.db.userTopic.upsert({
            where: { userId_topicId: { userId, topicId } },
            create: { userId, topicId },
            update: {}
        });

        return { topicId, subscribed: true };
    }

    async unsubscribe(userId: string, topicId: string): Promise<{ topicId: string; subscribed: false }> {
        await this.ensureSubscribableTopic(userId, topicId);
        await this.db.userTopic.deleteMany({ where: { userId, topicId } });

        return { topicId, subscribed: false };
    }

    private async ensureSubscribableTopic(userId: string, topicId: string): Promise<Topic> {
        const topic = await this.db.topic.findUnique({ where: { id: topicId } });
        if (!topic) {
            throw new NotFoundError('Topic not found.');
        }

        if (topic.visibility === 'USER_PRIVATE' && topic.createdByUserId !== userId) {
            throw new AuthorizationError('Cannot access another user\'s private topic.');
        }

        return topic;
    }

    private assertCanMutateTopic(userId: string, userRole: UserRole, topic: Topic): void {
        if (topic.visibility === 'CURATED') {
            if (userRole !== 'ADMIN') {
                throw new AuthorizationError('Only admins can manage curated topics.');
            }
            return;
        }

        if (topic.createdByUserId !== userId) {
            throw new AuthorizationError('Cannot manage another user\'s private topic.');
        }
    }

    private async validateCategoryCodes(categoryCodes: string[]): Promise<string[]> {
        const uniqueCodes = [...new Set(categoryCodes.map((code) => code.trim()).filter(Boolean))];
        if (uniqueCodes.length === 0) {
            throw new ValidationServiceError('Select at least one arXiv category.');
        }

        const categories = await this.db.arxivCategory.findMany({ where: { code: { in: uniqueCodes } } });
        const foundCodes = new Set(categories.map((category) => category.code));
        const missingCodes = uniqueCodes.filter((code) => !foundCodes.has(code));
        if (missingCodes.length > 0) {
            throw new ValidationServiceError('Unknown arXiv category code.', { categoryCodes: missingCodes });
        }

        return uniqueCodes;
    }

    private findDuplicateTopic(normalizedName: string, visibility: Topic['visibility'], createdByUserId: string | null): Promise<Topic | null> {
        return this.db.topic.findFirst({
            where: {
                normalizedName,
                visibility,
                createdByUserId
            }
        });
    }

    private toTopicDto(topic: TopicWithCurrentUserSubscription): TopicDto {
        const { users: _users, categories: topicCategories, ...topicFields } = topic;
        return {
            ...topicFields,
            categories: topicCategories?.map(({ category }) => category) ?? [],
            isSubscribed: Boolean(topic.users?.length)
        };
    }
}

export function normalizeTopicName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function normalizeTopicQuery(query: string): string {
    return query.trim().replace(/\s+/g, ' ');
}

function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export const topicService = new TopicService();