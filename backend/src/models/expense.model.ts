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

export const PAYMENT_METHODS = ['Carte bancaire', 'Virement', 'Prélèvement'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Expense {
    id: string;
    label: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    paymentMethod: PaymentMethod;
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