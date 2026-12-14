import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../models/expense.model.js';
import { getExpenses, getExpenseSummary } from '../services/expense.service.js';
import { getMonthlyTotals, getPaymentMethodTotals } from '../services/chart-data.service.js';
import {
    getLatestProgress,
    progressEvents,
    type ProgressEvent,
} from '../services/analysis-progress.service.js';
import { getReport } from '../services/report-details.service.js';
import { getCurrentMonth } from '../utils/date.js';

export const expensesRoutes = new Hono();
export const reportsRoutes = new Hono();

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_PATTERN = /^\d{4}$/;

function isValidMonth(month: string): boolean {
    return MONTH_PATTERN.test(month);
}

function isValidYear(year: string): boolean {
    if (!YEAR_PATTERN.test(year)) return false;
    const value = Number(year);
    return value >= 2000 && value <= 2100;
}

function isValidCategory(category: string): category is ExpenseCategory {
    return (EXPENSE_CATEGORIES as readonly string[]).includes(category);
}

expensesRoutes.get('/', (c) => {
    const month = c.req.query('month');
    const category = c.req.query('category');

    if (month && !isValidMonth(month)) {
        return c.json({ error: 'Le mois doit respecter le format YYYY-MM.' }, 400);
    }

    if (category && !isValidCategory(category)) {
        return c.json({ error: 'Catégorie de dépense invalide.' }, 400);
    }

    const data = getExpenses({
        ...(month ? { month } : {}),
        ...(category ? { category: category as ExpenseCategory } : {}),
    });

    return c.json({ data });
});

expensesRoutes.get('/summary', (c) => {
    // `||` et non `??` : un mois vide ('') retombe sur le mois courant.
    const month = c.req.query('month') || getCurrentMonth();
    const category = c.req.query('category');

    if (!isValidMonth(month)) {
        return c.json({ error: 'Le mois doit respecter le format YYYY-MM.' }, 400);
    }

    if (category && !isValidCategory(category)) {
        return c.json({ error: 'Catégorie de dépense invalide.' }, 400);
    }

    return c.json({
        data: getExpenseSummary(month, (category || undefined) as ExpenseCategory | undefined),
    });
});

// Totaux mensuels d'une année (graphique « Évolution mensuelle »).
expensesRoutes.get('/monthly-totals', (c) => {
    const year = c.req.query('year') || getCurrentMonth().slice(0, 4);

    if (!isValidYear(year)) {
        return c.json({ error: "L'année doit respecter le format YYYY (2000-2100)." }, 400);
    }

    return c.json({ data: getMonthlyTotals(Number(year)) });
});

// Répartition par moyen de paiement d'un mois.
expensesRoutes.get('/payment-methods', (c) => {
    const month = c.req.query('month') || getCurrentMonth();

    if (!isValidMonth(month)) {
        return c.json({ error: 'Le mois doit respecter le format YYYY-MM.' }, 400);
    }

    return c.json({ data: getPaymentMethodTotals(month) });
});

// ⚠️ Cette route DOIT rester déclarée AVANT `reportsRoutes.get('/:id')`,
// sinon "progress" serait interprété comme un identifiant de rapport.
// Flux SSE de la progression des analyses (remplace le polling côté front).
reportsRoutes.get('/progress/stream', (c) =>
    streamSSE(c, async (stream) => {
        const send = (progress: ProgressEvent) =>
            stream.writeSSE({ event: 'progress', data: JSON.stringify(progress) });

        // État courant envoyé dès la connexion (et à chaque reconnexion automatique).
        const latest = getLatestProgress();
        if (latest) await send(latest);

        const onUpdate = (progress: ProgressEvent) => {
            void send(progress).catch(() => undefined);
        };
        progressEvents.on('update', onUpdate);

        // Heartbeat : évite les coupures par proxy / load balancer sur une connexion silencieuse.
        const heartbeat = setInterval(() => {
            void stream.writeSSE({ event: 'ping', data: '' }).catch(() => undefined);
        }, 15_000);

        await new Promise<void>((resolve) => stream.onAbort(resolve));

        clearInterval(heartbeat);
        progressEvents.off('update', onUpdate);
    }),
);

reportsRoutes.get('/:id', (c) => {
    const report = getReport(c.req.param('id'));

    if (!report) {
        return c.json({ error: 'Report not found' }, 404);
    }

    return c.json({ data: report });
});