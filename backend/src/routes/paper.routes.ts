import { Router } from 'express';

import * as favoriteController from '../controllers/favorite.controller.js';
import * as paperController from '../controllers/paper.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { paperListQuerySchema, paperParamsSchema } from '../validators/paper.schema.js';

export const paperRouter = Router();

paperRouter.use(requireAuth);

paperRouter.get('/', validateRequest({ query: paperListQuerySchema }), paperController.listPapers);
paperRouter.post('/fetch', requireRole('ADMIN'), paperController.triggerFetch);
paperRouter.get('/:paperId', validateRequest({ params: paperParamsSchema }), paperController.getPaperDetail);
paperRouter.post('/:paperId/summary', validateRequest({ params: paperParamsSchema }), paperController.summarizePaper);
paperRouter.post('/:paperId/favorite', validateRequest({ params: paperParamsSchema }), favoriteController.favoritePaper);
paperRouter.delete('/:paperId/favorite', validateRequest({ params: paperParamsSchema }), favoriteController.unfavoritePaper);