import { z } from 'zod';

export const topicNameSchema = z.string().trim().min(1, 'Topic name is required.');
export const topicQuerySchema = z.string().trim().min(1, 'Topic query is required.');
export const arxivCategoryCodeSchema = z.string().trim().min(1, 'Category code is required.');

export const topicBodySchema = z.object({
    name: topicNameSchema,
    query: topicQuerySchema.optional(),
    categoryCodes: z.array(arxivCategoryCodeSchema).min(1, 'Select at least one arXiv category.')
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
        .default(false),
    visibility: z.enum(['CURATED', 'USER_PRIVATE']).optional()
});

export type TopicBodyInput = z.infer<typeof topicBodySchema>;
export type TopicParamsInput = z.infer<typeof topicParamsSchema>;
export type TopicListQueryInput = z.infer<typeof topicListQuerySchema>;