import { Router } from 'express';

import { authRouter } from './auth.routes.js';
import { topicRouter } from './topic.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/topics', topicRouter);
