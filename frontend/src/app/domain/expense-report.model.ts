import type { ExpenseCategory, ExpenseSummary } from './expense.model';

/** Miroir de la sortie du workflow `expenseAnalysisWorkflow` (backend). */
export interface ExpenseAnalysisReport {
    reportId: string; // UUID produit par l'étape `save-report` du workflow
    month: string;
    stats: {
        month: string;
        previousMonth: string;
        isPartialMonth: boolean; // true si le mois analysé est le mois en cours
        summary: ExpenseSummary;
        previousTotal: number;
        totalDeltaPercent: number | null;
        topCategories: { category: ExpenseCategory; total: number }[];
        variations: {
            category: ExpenseCategory;
            current: number;
            previous: number;
            deltaAmount: number;
            deltaPercent: number | null; // null = pas de dépense le mois précédent
        }[];
        unusualExpenses: {
            id: string;
            label: string;
            category: ExpenseCategory;
            amount: number;
            previousCategoryAverage: number;
        }[];
    };
    categoryCheck: {
        checkedCount: number;
        skipped?: boolean; // true si la vérification n'a pas pu être effectuée
        inconsistent: {
            id: string;
            label: string;
            currentCategory: ExpenseCategory;
            suggestedCategory: ExpenseCategory;
        }[];
    };
    findings: string;
    report: string; // Markdown
}