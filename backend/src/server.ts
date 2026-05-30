import 'dotenv/config';

import { app } from './app.js';
import { getStartupEnv } from './config/env.js';
import { prisma } from './models/prisma.js';
import { fetchSchedulerService } from './services/fetch-scheduler.service.js';

const env = getStartupEnv();
const port = env.PORT;

const server = app.listen(port, () => {
    console.log(`SciNews API listening on port ${port}`);
    fetchSchedulerService.start();
});

async function shutdown(signal: NodeJS.Signals): Promise<void> {
    console.log(`Received ${signal}. Shutting down SciNews API...`);
    fetchSchedulerService.stop();

    server.close(async (error) => {
        if (error) {
            console.error('Error while closing HTTP server:', error);
            process.exitCode = 1;
        }

        try {
            await prisma.$disconnect();
        } catch (disconnectError) {
            console.error('Error while disconnecting Prisma:', disconnectError);
            process.exitCode = 1;
        } finally {
            process.exit();
        }
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);