import { inject, Service } from '@angular/core';
import { registerFrontendTool, registerRenderToolCall } from '@copilotkit/angular';
import { z } from 'zod';

import { EXPENSE_CATEGORIES } from '../domain/expense.model';
import { ExpensesFacade } from '../application/expenses.facade';
import { ExpenseSummaryCard } from '../a2ui/expense-summary-card/expense-summary-card';
import { ExpenseReportCard } from '../a2ui/expense-report-card/expense-report-card';

@Service()
export class ExpenseCopilotToolsService {
    private readonly facade = inject(ExpensesFacade);

    constructor() {
        registerRenderToolCall({
            name: 'getExpenses',
            args: z.object({
                month: z.string().optional(),
                category: z.string().optional(),
            }),
            component: ExpenseSummaryCard,
        });
        registerRenderToolCall({
            name: 'workflow-expenseAnalysisWorkflow',
            args: z.object({
                inputData: z.object({ month: z.string().optional() }).optional(),
            }),
            component: ExpenseReportCard,
        });
        registerFrontendTool({
            name: 'setExpenseFilters',
            agentId: 'expenseAgent',
            description:
                'Modifie les filtres du dashboard (mois YYYY-MM et/ou catégorie). ' +
                'category=null supprime le filtre de catégorie. ' +
                'Les paramètres omis conservent leur valeur actuelle.',
            parameters: z.object({
                month: z
                    .string()
                    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
                    .optional()
                    .describe('Mois à afficher, format YYYY-MM.'),
                category: z
                    .enum(EXPENSE_CATEGORIES)
                    .nullable()
                    .optional()
                    .describe('Catégorie, ou null pour toutes les catégories.'),
            }),
            handler: async ({ month, category }) => {
                try {
                    if (month !== undefined) {
                        this.facade.setMonth(month);
                    }
                    if (category !== undefined) {
                        this.facade.setCategory(category ?? '');
                    }
                    return {
                        success: true,
                        month: this.facade.month(),
                        category: this.facade.category() || null,
                    };
                } catch (error) {
                    return { success: false, error: String(error) };
                }
            },
        });
    }
}