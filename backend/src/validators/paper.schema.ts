import { z } from 'zod';

const optionalTrimmedString = z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().optional()
);

const positiveIntegerFromQuery = (defaultValue: number, max?: number) =>
    z.preprocess(
        (value) => (value === undefined || value === '' ? defaultValue : Number(value)),
        z
            .number({ invalid_type_error: 'Must be a number.' })
            .int('Must be an integer.')
            .min(1, 'Must be at least 1.')
            .max(max ?? Number.MAX_SAFE_INTEGER, `Must be at most ${max ?? Number.MAX_SAFE_INTEGER}.`)
    );

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

const dateFromQuery = (boundary: 'start' | 'end') => z.preprocess(
    (value) => {
        if (typeof value !== 'string' || value.trim() === '') {
            return undefined;
        }

        const trimmedValue = value.trim();
        const dateValue = dateOnlyPattern.test(trimmedValue)
            ? `${trimmedValue}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`
            : trimmedValue;
        const date = new Date(dateValue);
        return Number.isNaN(date.getTime()) ? value : date;
    },
    z.date({ invalid_type_error: 'Must be a valid date.' }).optional()
);

export const paperListQuerySchema = z.object({
    page: positiveIntegerFromQuery(1),
    pageSize: positiveIntegerFromQuery(20, 100),
    keyword: optionalTrimmedString,
    topicId: optionalTrimmedString,
    category: optionalTrimmedString,
    author: optionalTrimmedString,
    publishedFrom: dateFromQuery('start'),
    publishedTo: dateFromQuery('end')
});

export const paperParamsSchema = z.object({
    paperId: z.string().trim().min(1, 'Paper id is required.')
});

export type PaperListQuery = z.infer<typeof paperListQuerySchema>;