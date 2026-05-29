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

const runtimeEnvSchema = z.object({
    JWT_SECRET: z.string().trim().min(1, 'JWT_SECRET is required.'),
    BCRYPT_COST: bcryptCostSchema.default(12)
});

const startupEnvSchema = runtimeEnvSchema.extend({
    DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required.'),
    PORT: portSchema.default(3000)
});

export type RuntimeEnv = z.infer<typeof runtimeEnvSchema>;
export type StartupEnv = z.infer<typeof startupEnvSchema>;

export function getRuntimeEnv(env: NodeJS.ProcessEnv = process.env): RuntimeEnv {
    return runtimeEnvSchema.parse(env);
}

export function getStartupEnv(env: NodeJS.ProcessEnv = process.env): StartupEnv {
    return startupEnvSchema.parse(env);
}

export function getJwtSecret(): string {
    return getRuntimeEnv().JWT_SECRET;
}

export function getBcryptCost(): number {
    return getRuntimeEnv().BCRYPT_COST;
}