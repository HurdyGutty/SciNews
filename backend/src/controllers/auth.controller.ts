import type { RequestHandler } from 'express';

import { authService } from '../services/auth.service.js';

export const register: RequestHandler = async (req, res, next) => {
    try {
        const user = await authService.register(req.body);
        res.status(201).json({ user });
    } catch (error) {
        next(error);
    }
};

export const login: RequestHandler = async (req, res, next) => {
    try {
        const result = await authService.login(req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const me: RequestHandler = async (req, res, next) => {
    try {
        const user = await authService.getCurrentUser(req.user!.id);
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};