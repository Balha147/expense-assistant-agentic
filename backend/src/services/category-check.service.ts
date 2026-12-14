import { z } from 'zod';
import { categoryAgent } from '../agent/category-agent.js';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../models/expense.model.js';

export interface ExpenseToCheck {
    id: string;
    label: string;
    currentCategory: ExpenseCategory;
}

export interface CategoryCheckItem {
    id: string;
    currentCategory: ExpenseCategory;
    suggestedCategory: ExpenseCategory;
    isConsistent: boolean;
}

const suggestionsSchema = z.object({
    expenses: z.array(
        z.object({
            id: z.string(),
            suggestedCategory: z.enum(EXPENSE_CATEGORIES),
        }),
    ),
});

/**
 * Délègue la classification au Category Agent, puis valide et calcule
 * la cohérence EN CODE (jamais par le LLM).
 * Utilisé par categorizeExpensesTool ET par le workflow.
 */
export async function checkExpenseCategories(
    expenses: ExpenseToCheck[],
): Promise<CategoryCheckItem[]> {
    const inputIds = expenses.map((e) => e.id);
    if (new Set(inputIds).size !== inputIds.length) {
        throw new Error('Duplicate expense IDs in input.');
    }

    const prompt = `
Analyze the following expenses and suggest one category for each expense.

Expenses:
${JSON.stringify(expenses.map(({ id, label }) => ({ id, label })))}
`;

    const response = await categoryAgent.generate(prompt, {
        structuredOutput: { schema: suggestionsSchema },
    });

    if (!response.object) {
        throw new Error('Category Agent returned no structured result.');
    }

    const suggestions = suggestionsSchema.parse(response.object).expenses;
    const suggestionIds = suggestions.map((s) => s.id);

    if (
        suggestions.length !== expenses.length ||
        new Set(suggestionIds).size !== suggestionIds.length ||
        inputIds.some((id) => !suggestionIds.includes(id))
    ) {
        throw new Error('Category Agent returned missing, duplicate or unexpected expense IDs.');
    }

    const byId = new Map(suggestions.map((s) => [s.id, s.suggestedCategory]));

    return expenses.map((e) => {
        const suggestedCategory = byId.get(e.id)!;
        return {
            id: e.id,
            currentCategory: e.currentCategory,
            suggestedCategory,
            isConsistent: e.currentCategory === suggestedCategory,
        };
    });
}