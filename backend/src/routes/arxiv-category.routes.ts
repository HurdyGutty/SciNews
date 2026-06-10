import { Router } from 'express';

import * as arxivCategoryController from '../controllers/arxiv-category.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const arxivCategoryRouter = Router();

arxivCategoryRouter.use(requireAuth);
arxivCategoryRouter.get('/', arxivCategoryController.listArxivCategories);