import { z } from 'zod';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../models/expense.model.js';
import { getCurrentMonth, getPreviousMonthOf } from '../utils/date.js';
import { getExpenses, getExpenseSummary } from './expense.service.js';

const categorySchema = z.enum(EXPENSE_CATEGORIES);

export const summarySchema = z.object({
    month: z.string(),
    total: z.number(),
    count: z.number(),
    average: z.number(),
    categoryTotals: z.array(z.object({ category: categorySchema, total: z.number() })),
});

export const analysisStatsSchema = z.object({
    month: z.string(),
    previousMonth: z.string(),
    // true si le mois analysé est le mois en cours : la comparaison n'est alors pas à périmètre égal.
    isPartialMonth: z.boolean(),
    summary: summarySchema,
    previousTotal: z.number(),
    totalDeltaPercent: z.number().nullable(),
    topCategories: z.array(z.object({ category: categorySchema, total: z.number() })),
    variations: z.array(
        z.object({
            category: categorySchema,
            current: z.number(),
            previous: z.number(),
            deltaAmount: z.number(),
            deltaPercent: z.number().nullable(), // null si previous = 0
        }),
    ),
    unusualExpenses: z.array(
        z.object({
            id: z.string(),
            label: z.string(),
            category: categorySchema,
            amount: z.number(),
            previousCategoryAverage: z.number(),
        }),
    ),
});

export type AnalysisStats = z.infer<typeof analysisStatsSchema>;

const round = (n: number, digits = 2) => Number(n.toFixed(digits));

export function computeAnalysis(month: string): AnalysisStats {
    const previousMonth = getPreviousMonthOf(month);

    const summary = getExpenseSummary(month);
    const previousSummary = getExpenseSummary(previousMonth);

    const currentByCategory = new Map(summary.categoryTotals.map((c) => [c.category, c.total]));
    const previousByCategory = new Map(
        previousSummary.categoryTotals.map((c) => [c.category, c.total]),
    );

    // Union des catégories : une catégorie absente ce mois-ci apparaît avec current = 0.
    const categories = new Set<ExpenseCategory>([
        ...currentByCategory.keys(),
        ...previousByCategory.keys(),
    ]);

    const variations = [...categories]
        .map((category) => {
            const current = currentByCategory.get(category) ?? 0;
            const previous = previousByCategory.get(category) ?? 0;
            return {
                category,
                current,
                previous,
                deltaAmount: round(current - previous),
                deltaPercent: previous > 0 ? round(((current - previous) / previous) * 100, 1) : null,
            };
        })
        .sort((a, b) => b.current - a.current);

    // Règle simple et explicable : une dépense est "inhabituelle" si elle vaut au moins
    // 2x la dépense moyenne de la MÊME catégorie le mois précédent.
    // Une seule lecture du mois précédent : une catégorie n'entre dans la Map que si elle
    // a au moins une dépense, donc aucune division par zéro possible.
    const previousAmounts = new Map<ExpenseCategory, number[]>();
    for (const e of getExpenses({ month: previousMonth })) {
        const list = previousAmounts.get(e.category) ?? [];
        list.push(e.amount);
        previousAmounts.set(e.category, list);
    }

    const previousAverageByCategory = new Map<ExpenseCategory, number>();
    for (const [category, amounts] of previousAmounts) {
        previousAverageByCategory.set(
            category,
            amounts.reduce((sum, a) => sum + a, 0) / amounts.length,
        );
    }

    const unusualExpenses = getExpenses({ month })
        .filter((e) => {
            const avg = previousAverageByCategory.get(e.category);
            return avg !== undefined && e.amount >= avg * 2;
        })
        .map((e) => ({
            id: e.id,
            label: e.label,
            category: e.category,
            amount: e.amount,
            previousCategoryAverage: round(previousAverageByCategory.get(e.category)!),
        }));

    return {
        month,
        previousMonth,
        isPartialMonth: month === getCurrentMonth(),
        summary,
        previousTotal: previousSummary.total,
        totalDeltaPercent:
            previousSummary.total > 0
                ? round(((summary.total - previousSummary.total) / previousSummary.total) * 100, 1)
                : null,
        topCategories: summary.categoryTotals.slice(0, 3),
        variations,
        unusualExpenses,
    };
}