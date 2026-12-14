import { Agent } from '@mastra/core/agent';

import { getExpensesTool } from '../tools/get-expenses.tool.js';
import { categorizeExpensesTool } from '../tools/categorize-expenses.tool.js';
import { getInstructions } from '../prompt/instructions.js';
import { expenseAnalysisWorkflow } from '../workflows/expense-analysis.workflow.js';
import { modelAdvanced } from '../config/mastra.config.js';

// Manager : comprend la demande, choisit entre tool direct et workflow.
// La clé enregistrée dans Mastra reste `expenseAgent` (c'est l'agentId du front).
export const expenseAgent = new Agent({
    id: 'expense-assistant',
    name: 'Expense Manager',

    instructions: () => getInstructions(),

    model: modelAdvanced,

    tools: {
        getExpenses: getExpensesTool,
        categorizeExpenses: categorizeExpensesTool,
    },

    workflows: { expenseAnalysisWorkflow },
});