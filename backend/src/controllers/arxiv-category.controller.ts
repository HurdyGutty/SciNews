import type { RequestHandler } from 'express';

import { arxivCategoryService } from '../services/arxiv-category.service.js';

export const listArxivCategories: RequestHandler = async (_req, res, next) => {
    try {
        const categories = await arxivCategoryService.listCategories();
        res.status(200).json({ categories });
    } catch (error) {
        next(error);
    }
};