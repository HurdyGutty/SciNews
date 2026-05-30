import { z } from 'zod';

export const topicNameSchema = z.string().trim().min(1, 'Topic name is required.');

export const topicBodySchema = z.object({
    name: topicNameSchema
});

export const topicParamsSchema = z.object({
    topicId: z.string().trim().min(1, 'Topic id is required.')
});

export const topicListQuerySchema = z.object({
    subscribedOnly: z
        .preprocess((value) => {
            if (value === undefined) {
                return false;
            }

            if (value === 'true') {
                return true;
            }

            if (value === 'false') {
                return false;
            }

            return value;
        }, z.boolean())
        .default(false)
});

export type TopicBodyInput = z.infer<typeof topicBodySchema>;
export type TopicParamsInput = z.infer<typeof topicParamsSchema>;
export type TopicListQueryInput = z.infer<typeof topicListQuerySchema>;