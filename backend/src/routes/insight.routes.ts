import { Router } from 'express';

import * as insightController from '../controllers/insight.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const insightRouter = Router();

insightRouter.use(requireAuth);

insightRouter.get('/papers/:paperId/related', insightController.getRelatedPapers);
insightRouter.get('/topics/trends', insightController.getTopicTrends);
insightRouter.get('/papers/must-read', insightController.getMustReadPapers);