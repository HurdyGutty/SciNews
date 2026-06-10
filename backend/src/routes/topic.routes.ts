import { Router } from 'express';

import * as topicController from '../controllers/topic.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { topicBodySchema, topicListQuerySchema, topicParamsSchema } from '../validators/topic.schema.js';

export const topicRouter = Router();

topicRouter.use(requireAuth);

topicRouter.get('/', validateRequest({ query: topicListQuerySchema }), topicController.listTopics);
topicRouter.post('/curated', requireRole('ADMIN'), validateRequest({ body: topicBodySchema }), topicController.createCuratedTopic);
topicRouter.post('/', validateRequest({ body: topicBodySchema }), topicController.createTopic);
topicRouter.patch('/:topicId', validateRequest({ params: topicParamsSchema, body: topicBodySchema }), topicController.updateTopic);
topicRouter.delete('/:topicId', validateRequest({ params: topicParamsSchema }), topicController.deleteTopic);
topicRouter.post('/:topicId/subscribe', validateRequest({ params: topicParamsSchema }), topicController.subscribe);
topicRouter.delete('/:topicId/subscribe', validateRequest({ params: topicParamsSchema }), topicController.unsubscribe);