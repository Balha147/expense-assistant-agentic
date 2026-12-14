import { serve } from '@hono/node-server';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 4555);

async function startServer(): Promise<void> {
    const app = await createApp();

    serve(
        {
            fetch: app.fetch,
            port,
        },
        (info) => {
            console.info(
                `Expense Assistant API running at http://localhost:${info.port}`,
            );
        },
    );
}

startServer().catch((error: unknown) => {
    console.error('Failed to start Expense Assistant API:', error);
    process.exitCode = 1;
});