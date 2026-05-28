import type { RequestHandler } from 'express';

import { sseService } from '../services/sse.service.js';

export const openSseStream: RequestHandler = (req, res) => {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const connection = sseService.connect(req.user!.id, res);

    req.on('close', () => {
        connection.close();
    });
};