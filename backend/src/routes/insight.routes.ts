import { Router } from 'express';

import * as insightController from '../controllers/insight.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
    duplicateCandidateQuerySchema,
    mustReadQuerySchema,
    relatedPaperParamsSchema,
    relatedPaperQuerySchema,
    topicTrendQuerySchema
} from '../validators/insight.schema.js';

export const insightRouter = Router();

insightRouter.use(requireAuth);

insightRouter.get('/papers/must-read', validateRequest({ query: mustReadQuerySchema }), insightController.getMustReadPapers);
insightRouter.get('/papers/duplicates', validateRequest({ query: duplicateCandidateQuerySchema }), insightController.getDuplicateCandidates);
insightRouter.get('/papers/:paperId/related', validateRequest({ params: relatedPaperParamsSchema, query: relatedPaperQuerySchema }), insightController.getRelatedPapers);
insightRouter.get('/topics/trends', validateRequest({ query: topicTrendQuerySchema }), insightController.getTopicTrends);