import { Router } from 'express';

import { arxivCategoryRouter } from './arxiv-category.routes.js';
import { authRouter } from './auth.routes.js';
import { favoriteRouter } from './favorite.routes.js';
import { insightRouter } from './insight.routes.js';
import { paperRouter } from './paper.routes.js';
import { sseRouter } from './sse.routes.js';
import { topicRouter } from './topic.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/arxiv-categories', arxivCategoryRouter);
apiRouter.use('/topics', topicRouter);
apiRouter.use('/papers', paperRouter);
apiRouter.use('/favorites', favoriteRouter);
apiRouter.use('/sse', sseRouter);
apiRouter.use('/insights', insightRouter);
