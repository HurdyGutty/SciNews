import { z } from 'zod';

const bcryptCostSchema = z.coerce
    .number({ invalid_type_error: 'BCRYPT_COST must be a number.' })
    .int('BCRYPT_COST must be an integer.')
    .min(4, 'BCRYPT_COST must be at least 4.')
    .max(15, 'BCRYPT_COST must be at most 15.');

const portSchema = z.coerce
    .number({ invalid_type_error: 'PORT must be a number.' })
    .int('PORT must be an integer.')
    .min(1, 'PORT must be at least 1.')
    .max(65535, 'PORT must be at most 65535.');

const arxivRateLimitSchema = z.coerce
    .number({ invalid_type_error: 'ARXIV_RATE_LIMIT_MS must be a number.' })
    .int('ARXIV_RATE_LIMIT_MS must be an integer.')
    .min(3000, 'ARXIV_RATE_LIMIT_MS must be at least 3000.');

const DAILY_FETCH_INTERVAL_MS = 86_400_000;

const arxivEnvSchema = z.object({
    ARXIV_BASE_URL: z.string().trim().url('ARXIV_BASE_URL must be a valid URL.').default('https://export.arxiv.org/api/query'),
    ARXIV_RATE_LIMIT_MS: arxivRateLimitSchema.default(3000)
});

const ollamaTimeoutSchema = z.coerce
    .number({ invalid_type_error: 'OLLAMA_TIMEOUT_MS must be a number.' })
    .int('OLLAMA_TIMEOUT_MS must be an integer.')
    .min(1000, 'OLLAMA_TIMEOUT_MS must be at least 1000.');

const summarizationEnvSchema = z.object({
    SUMMARIZATION_PROVIDER: z.enum(['extractive', 'ollama']).default('ollama'),
    OLLAMA_BASE_URL: z.string().trim().url('OLLAMA_BASE_URL must be a valid URL.').default('http://localhost:11434'),
    OLLAMA_MODEL: z.string().trim().min(1, 'OLLAMA_MODEL is required.').default('qwen2.5:1.5b'),
    OLLAMA_TIMEOUT_MS: ollamaTimeoutSchema.default(30000)
});

const booleanFromEnv = z.preprocess(
    (value) => {
        if (value === undefined || value === '') {
            return undefined;
        }

        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();
            if (normalized === 'true') return true;
            if (normalized === 'false') return false;
        }

        return value;
    },
    z.boolean({ invalid_type_error: 'Must be true or false.' })
);

const fetchSchedulerEnvSchema = z.object({
    ARXIV_FETCH_ENABLED: booleanFromEnv.default(false),
    ARXIV_FETCH_INTERVAL_MS: z.coerce
        .number({ invalid_type_error: 'ARXIV_FETCH_INTERVAL_MS must be a number.' })
        .int('ARXIV_FETCH_INTERVAL_MS must be an integer.')
        .min(DAILY_FETCH_INTERVAL_MS, 'ARXIV_FETCH_INTERVAL_MS must be at least 86400000.')
        .default(DAILY_FETCH_INTERVAL_MS),
    ARXIV_FETCH_RUN_IMMEDIATELY: booleanFromEnv.default(false),
    ARXIV_FETCH_MAX_RESULTS: z.coerce
        .number({ invalid_type_error: 'ARXIV_FETCH_MAX_RESULTS must be a number.' })
        .int('ARXIV_FETCH_MAX_RESULTS must be an integer.')
        .min(1, 'ARXIV_FETCH_MAX_RESULTS must be at least 1.')
        .max(100, 'ARXIV_FETCH_MAX_RESULTS must be at most 100.')
        .default(25)
});

const runtimeEnvSchema = z.object({
    JWT_SECRET: z.string().trim().min(1, 'JWT_SECRET is required.'),
    BCRYPT_COST: bcryptCostSchema.default(12),
    ...arxivEnvSchema.shape,
    ...summarizationEnvSchema.shape
});

const startupEnvSchema = runtimeEnvSchema.extend({
    DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required.'),
    PORT: portSchema.default(3000)
});

export type RuntimeEnv = z.infer<typeof runtimeEnvSchema>;
export type StartupEnv = z.infer<typeof startupEnvSchema>;
export type ArxivEnv = z.infer<typeof arxivEnvSchema>;
export type SummarizationEnv = z.infer<typeof summarizationEnvSchema>;
export type FetchSchedulerEnv = z.infer<typeof fetchSchedulerEnvSchema>;

export function getRuntimeEnv(env: NodeJS.ProcessEnv = process.env): RuntimeEnv {
    return runtimeEnvSchema.parse(env);
}

export function getStartupEnv(env: NodeJS.ProcessEnv = process.env): StartupEnv {
    return startupEnvSchema.parse(env);
}

export function getArxivEnv(env: NodeJS.ProcessEnv = process.env): ArxivEnv {
    return arxivEnvSchema.parse(env);
}

export function getSummarizationEnv(env: NodeJS.ProcessEnv = process.env): SummarizationEnv {
    return summarizationEnvSchema.parse(env);
}

export function getFetchSchedulerEnv(env: NodeJS.ProcessEnv = process.env): FetchSchedulerEnv {
    return fetchSchedulerEnvSchema.parse(env);
}

export function getJwtSecret(): string {
    return getRuntimeEnv().JWT_SECRET;
}

export function getBcryptCost(): number {
    return getRuntimeEnv().BCRYPT_COST;
}

export function getArxivBaseUrl(): string {
    return getArxivEnv().ARXIV_BASE_URL;
}

export function getArxivRateLimitMs(): number {
    return getArxivEnv().ARXIV_RATE_LIMIT_MS;
}