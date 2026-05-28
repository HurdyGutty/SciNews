import { Router } from 'express';

import { openSseStream } from '../controllers/sse.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const sseRouter = Router();

sseRouter.get('/', requireAuth, openSseStream);