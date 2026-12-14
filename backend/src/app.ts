
import 'dotenv/config';

import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { Mastra } from '@mastra/core';
import {
    HonoBindings,
    HonoVariables,
    MastraServer,
} from '@mastra/hono';

import {
    CopilotRuntime,
    createCopilotRuntimeHandler,
    InMemoryAgentRunner,
} from '@copilotkit/runtime/v2';

import { MastraAgent } from '@ag-ui/mastra';

import { expenseAgent } from './agent/expense-agent.js';
import { expensesRoutes, reportsRoutes } from './routes/expenses.routes.js';
import { analysisAgent } from './agent/analysis-agent.js';
import { categoryAgent } from './agent/category-agent.js';
import { reportAgent } from './agent/report-agent.js';
import { expenseAnalysisWorkflow } from './workflows/expense-analysis.workflow.js';


const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:4200';

export async function createApp() {
    console.log('[BOOT] Démarrage du serveur Expense Assistant');
    const app = new Hono<{
        Bindings: HonoBindings;
        Variables: HonoVariables;
    }>();

    app.use(
        '*',
        cors({
            origin: frontendUrl,
            allowMethods: [
                'GET',
                'POST',
                'PUT',
                'PATCH',
                'DELETE',
                'OPTIONS',
            ],
            allowHeaders: [
                'Content-Type',
                'Authorization',
                'X-Requested-With',
            ],
            credentials: true,
        }),
    );

    app.use('*', async (c, next) => {
        const startedAt = Date.now();

        console.log(`[HTTP] → ${c.req.method} ${c.req.path}`);

        try {
            await next();
        } catch (error) {
            console.error(`[HTTP] ✗ ${c.req.method} ${c.req.path}`, error);
            throw error;
        }

        console.log(
            `[HTTP] ← ${c.req.method} ${c.req.path} ${c.res.status} (${Date.now() - startedAt} ms)`,
        );
    });

    app.get('/api/health', (c) =>
        c.json({
            status: 'ok',
            service: 'expense-assistant',
        }),
    );

    // API déterministe
    app.route('/api/reports', reportsRoutes);

    // API REST métier.
    app.route('/api/expenses', expensesRoutes);



    // Enregistrement de l'agent Mastra.
    const mastra = new Mastra({
        agents: { expenseAgent, categoryAgent, analysisAgent, reportAgent },
        workflows: { expenseAnalysisWorkflow },
    });

    // Conservation des endpoints Mastra.
    const mastraServer = new MastraServer({
        app,
        mastra,
    });

    await mastraServer.init();

    // Adaptateur AG-UI pour l'agent Mastra.
    const agents = MastraAgent.getLocalAgents({
        mastra,
        resourceId: 'expense-assistant',
    });

    // Runtime CopilotKit.
    const runtime = new CopilotRuntime({
        agents: {
            expenseAgent: agents.expenseAgent,
        },
        runner: new InMemoryAgentRunner(),
    });

    const copilotHandler = createCopilotRuntimeHandler({
        runtime,
        basePath: '/api/copilotkit',
    });

    app.all('/api/copilotkit/*', async (c) => {
        console.log('[CopilotKit] Requête reçue', {
            method: c.req.method,
            path: c.req.path,
        });

        try {
            const response = await copilotHandler(c.req.raw);

            console.log('[CopilotKit] Réponse', {
                status: response.status,
                contentType: response.headers.get('content-type'),
            });

            return response;
        } catch (error) {
            console.error('[CopilotKit] Erreur runtime :', error);
            throw error;
        }
    });

    return app;
}
