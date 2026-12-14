
export const EXPENSE_CATEGORIES = [
    'Alimentation',
    'Restaurants',
    'Transport',
    'Logement',
    'Loisirs',
    'Santé',
    'Abonnements',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type PaymentMethod =
    | 'Carte bancaire'
    | 'Virement'
    | 'Prélèvement';

export interface Expense {
    id: string;
    label: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    paymentMethod: PaymentMethod;
}

export interface ExpensesResponse {
    data: Expense[];
}

export interface ExpenseSummary {
    month: string;
    total: number;
    count: number;
    average: number;
    categoryTotals: {
        category: ExpenseCategory;
        total: number;
    }[];
}

export interface ExpenseSummaryResponse {
    data: ExpenseSummary;
}
