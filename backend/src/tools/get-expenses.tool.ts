import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../models/expense.model.js';
import { getExpenses, getExpenseSummary } from '../services/expense.service.js';
import { getCurrentMonth } from '../utils/date.js';

const expenseSchema = z.object({
    id: z.string(),
    label: z.string(),
    category: z.enum(EXPENSE_CATEGORIES),
    amount: z.number(),
    date: z.string(),
    paymentMethod: z.enum(PAYMENT_METHODS),
});

const summarySchema = z.object({
    month: z.string(),
    total: z.number(),
    count: z.number(),
    average: z.number(),
    categoryTotals: z.array(
        z.object({
            category: z.enum(EXPENSE_CATEGORIES),
            total: z.number(),
        }),
    ),
});

export const getExpensesTool = createTool({
    id: 'get-expenses',
    description:
        'Consulte les dépenses enregistrées. Peut filtrer par mois au format YYYY-MM et par catégorie. Retourne les dépenses ainsi que leur résumé financier pour le mois demandé.',

    inputSchema: z.object({
        month: z
            .string()
            .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
            .optional()
            .describe('Mois à consulter, au format YYYY-MM.'),

        category: z.enum(EXPENSE_CATEGORIES).optional().describe('Catégorie de dépenses à filtrer.'),
    }),

    outputSchema: z.object({
        expenses: z.array(expenseSchema),
        summary: summarySchema,
    }),

    execute: async ({ month, category }) => {
        const requestedMonth = month ?? getCurrentMonth();
        return {
            expenses: getExpenses({ month: requestedMonth, category }),
            summary: getExpenseSummary(requestedMonth, category),
        };
    },
});