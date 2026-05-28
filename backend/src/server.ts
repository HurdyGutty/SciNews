import 'dotenv/config';

import { app } from './app.js';
import { prisma } from './models/prisma.js';

const port = Number(process.env.PORT ?? 3000);

const server = app.listen(port, () => {
    console.log(`SciNews API listening on port ${port}`);
});

async function shutdown(signal: NodeJS.Signals): Promise<void> {
    console.log(`Received ${signal}. Shutting down SciNews API...`);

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