import { z } from 'zod';

const optionalPositiveInteger = (defaultValue?: number, max = 100) =>
    z.preprocess(
        (value) => {
            if (value === undefined || value === '') {
                return defaultValue;
            }

            return Number(value);
        },
        z
            .number({ invalid_type_error: 'Must be a number.' })
            .int('Must be an integer.')
            .min(1, 'Must be at least 1.')
            .max(max, `Must be at most ${max}.`)
            .optional()
    );

const optionalThreshold = z.preprocess(
    (value) => {
        if (value === undefined || value === '') {
            return undefined;
        }

        return Number(value);
    },
    z
        .number({ invalid_type_error: 'Must be a number.' })
        .min(0, 'Must be at least 0.')
        .max(1, 'Must be at most 1.')
        .optional()
);

const optionalDate = z.preprocess(
    (value) => {
        if (typeof value !== 'string' || value.trim() === '') {
            return undefined;
        }

        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date;
    },
    z.date({ invalid_type_error: 'Must be a valid date.' }).optional()
);

export const relatedPaperParamsSchema = z.object({
    paperId: z.string().trim().min(1, 'Paper id is required.')
});

export const relatedPaperQuerySchema = z.object({
    limit: optionalPositiveInteger(undefined, 20)
});

export const topicTrendQuerySchema = z.object({
    since: optionalDate
});

export const mustReadQuerySchema = z.object({
    limit: optionalPositiveInteger(undefined, 50)
});

export const duplicateCandidateQuerySchema = z.object({
    threshold: optionalThreshold
});