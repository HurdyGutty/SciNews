import { z } from 'zod';

const strongPassword = z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
    .regex(/\d/, 'Password must include at least one digit.')
    .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

export const registerSchema = z.object({
    username: z.string().trim().min(1, 'Username is required.'),
    email: z.string().trim().email('Email must be valid.').transform((email) => email.toLowerCase()),
    password: strongPassword
});

export const loginSchema = z.object({
    email: z.string().trim().email('Email must be valid.').transform((email) => email.toLowerCase()),
    password: z.string().min(1, 'Password is required.')
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;