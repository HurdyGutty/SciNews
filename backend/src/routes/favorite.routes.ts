import { Router } from 'express';

import * as favoriteController from '../controllers/favorite.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { paperListQuerySchema } from '../validators/paper.schema.js';

export const favoriteRouter = Router();

favoriteRouter.use(requireAuth);

favoriteRouter.get('/', validateRequest({ query: paperListQuerySchema.pick({ page: true, pageSize: true }) }), favoriteController.listFavorites);