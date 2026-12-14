import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

import { EXPENSE_CATEGORIES } from '../models/expense.model.js';
import { checkExpenseCategories } from '../services/category-check.service.js';

const expenseToAnalyzeSchema = z.object({
    id: z.string(),
    label: z.string(),
    currentCategory: z.enum(EXPENSE_CATEGORIES),
});

const categoryAnalysisSchema = z.object({
    expenses: z.array(
        z.object({
            id: z.string(),
            currentCategory: z.enum(EXPENSE_CATEGORIES),
            suggestedCategory: z.enum(EXPENSE_CATEGORIES),
            isConsistent: z.boolean(),
        }),
    ),
});

export const categorizeExpensesTool = createTool({
    id: 'categorize-expenses',

    description:
        'Analyzes actual expenses and checks whether their existing categories match the categories suggested by the specialized Category Agent.',

    inputSchema: z.object({
        expenses: z.array(expenseToAnalyzeSchema).min(1),
    }),

    outputSchema: categoryAnalysisSchema,

    // Délégation au Category Agent + validation des IDs + calcul de isConsistent :
    // tout est dans le service partagé avec le workflow.
    execute: async ({ expenses }) => ({
        expenses: await checkExpenseCategories(expenses),
    }),
});