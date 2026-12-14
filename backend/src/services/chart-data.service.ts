import { PAYMENT_METHODS, type PaymentMethod } from '../models/expense.model.js';
import { getExpenses } from './expense.service.js';

export interface MonthlyTotals {
    year: number;
    months: { month: number; total: number | null }[];
}

export interface PaymentMethodTotals {
    month: string;
    total: number;
    methods: { method: PaymentMethod; total: number; count: number }[];
}

const round2 = (n: number) => Number(n.toFixed(2));

/** Total des dépenses de chaque mois (1 à 12) d'une année. */
export function getMonthlyTotals(year: number): MonthlyTotals {
    const totals = new Array<number | null>(12).fill(null);

    for (const expense of getExpenses()) {
        if (!expense.date.startsWith(`${year}-`)) continue;

        const index = Number(expense.date.slice(5, 7)) - 1;
        totals[index] = (totals[index] ?? 0) + expense.amount;
    }

    return {
        year,
        months: totals.map((total, index) => ({
            month: index + 1,
            total: total === null ? null : round2(total),
        })),
    };
}

/** Répartition des dépenses d'un mois par moyen de paiement (tous les moyens sont renvoyés, même à 0). */
export function getPaymentMethodTotals(month: string): PaymentMethodTotals {
    const expenses = getExpenses({ month });

    const methods = PAYMENT_METHODS.map((method) => {
        const subset = expenses.filter((e) => e.paymentMethod === method);
        return {
            method,
            total: round2(subset.reduce((sum, e) => sum + e.amount, 0)),
            count: subset.length,
        };
    });

    return {
        month,
        total: round2(methods.reduce((sum, m) => sum + m.total, 0)),
        methods,
    };
}