import cors from 'cors';
import express from 'express';

import { errorMiddleware } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
    const app = express();

    app.use(cors());
    app.use(express.json());

    app.get('/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    app.use('/api', apiRouter);
    app.use(errorMiddleware);

    return app;
}

export const app = createApp();