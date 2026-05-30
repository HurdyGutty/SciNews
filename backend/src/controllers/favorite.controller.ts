import type { RequestHandler } from 'express';

import { favoriteService } from '../services/favorite.service.js';

export const favoritePaper: RequestHandler = async (req, res, next) => {
    try {
        const result = await favoriteService.favoritePaper(req.user!.id, String(req.params.paperId));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const unfavoritePaper: RequestHandler = async (req, res, next) => {
    try {
        const result = await favoriteService.unfavoritePaper(req.user!.id, String(req.params.paperId));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const listFavorites: RequestHandler = async (req, res, next) => {
    try {
        const result = await favoriteService.listFavorites(req.user!.id, req.query as unknown as { page: number; pageSize: number });
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};