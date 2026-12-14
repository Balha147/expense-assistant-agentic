import { Expense, ExpenseCategory, ExpenseSummary } from '../models/expense.model.js';

const expenses: Expense[] = [
    // ── Décembre 2026 (mois courant)
    { id: 'EXP-001', label: 'Courses Carrefour', category: 'Alimentation', amount: 68.45, date: '2026-12-09', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-004', label: 'Abonnement internet', category: 'Abonnements', amount: 29.99, date: '2026-12-03', paymentMethod: 'Prélèvement' },
    { id: 'EXP-005', label: 'Cinéma', category: 'Loisirs', amount: 24, date: '2026-12-07', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-029', label: 'Loyer', category: 'Logement', amount: 950, date: '2026-12-05', paymentMethod: 'Virement' },
    { id: 'EXP-030', label: 'Navigo', category: 'Transport', amount: 88.8, date: '2026-12-04', paymentMethod: 'Prélèvement' },

    // ── Novembre 2026
    { id: 'EXP-002', label: 'Restaurant italien', category: 'Restaurants', amount: 32.9, date: '2026-11-25', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-003', label: 'Navigo', category: 'Transport', amount: 88.8, date: '2026-11-24', paymentMethod: 'Prélèvement' },
    { id: 'EXP-006', label: 'Pharmacie', category: 'Santé', amount: 16.5, date: '2026-11-20', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-020', label: 'Loyer', category: 'Logement', amount: 950, date: '2026-11-05', paymentMethod: 'Virement' },
    { id: 'EXP-021', label: 'Abonnement internet', category: 'Abonnements', amount: 29.99, date: '2026-11-03', paymentMethod: 'Prélèvement' },
    { id: 'EXP-022', label: 'Abonnement streaming', category: 'Abonnements', amount: 13.99, date: '2026-11-15', paymentMethod: 'Prélèvement' },
    { id: 'EXP-023', label: 'Courses Monoprix', category: 'Alimentation', amount: 81.3, date: '2026-11-08', paymentMethod: 'Carte bancaire' },
    // Incohérence volontaire : devrait être "Restaurants" (teste isConsistent)
    { id: 'EXP-024', label: 'Uber Eats', category: 'Alimentation', amount: 27.4, date: '2026-11-12', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-025', label: 'Restaurant japonais', category: 'Restaurants', amount: 34, date: '2026-11-14', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-026', label: 'Brasserie entre collègues', category: 'Restaurants', amount: 36.5, date: '2026-11-20', paymentMethod: 'Carte bancaire' },
    // Dépense inhabituelle volontaire : >= 2x la moyenne Transport d'octobre (71,90 €)
    { id: 'EXP-027', label: 'Réparation vélo', category: 'Transport', amount: 240, date: '2026-11-18', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-028', label: 'Cinéma', category: 'Loisirs', amount: 24, date: '2026-11-29', paymentMethod: 'Carte bancaire' },

    // ── Octobre 2026 (base de comparaison pour novembre)
    { id: 'EXP-007', label: 'Loyer', category: 'Logement', amount: 950, date: '2026-10-05', paymentMethod: 'Virement' },
    { id: 'EXP-008', label: 'Courses du week-end', category: 'Alimentation', amount: 42.7, date: '2026-10-18', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-009', label: 'Déjeuner', category: 'Restaurants', amount: 18.6, date: '2026-10-17', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-010', label: 'Abonnement streaming', category: 'Abonnements', amount: 13.99, date: '2026-10-15', paymentMethod: 'Prélèvement' },
    { id: 'EXP-011', label: 'Essence', category: 'Transport', amount: 55, date: '2026-10-12', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-012', label: 'Concert', category: 'Loisirs', amount: 49.9, date: '2026-10-10', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-015', label: 'Abonnement internet', category: 'Abonnements', amount: 29.99, date: '2026-10-23', paymentMethod: 'Prélèvement' },
    { id: 'EXP-016', label: 'Navigo', category: 'Transport', amount: 88.8, date: '2026-10-24', paymentMethod: 'Prélèvement' },
    { id: 'EXP-017', label: 'Restaurant italien', category: 'Restaurants', amount: 32.9, date: '2026-10-25', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-018', label: 'Courses Carrefour', category: 'Alimentation', amount: 68.45, date: '2026-10-26', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-019', label: 'Cinéma', category: 'Loisirs', amount: 24, date: '2026-10-22', paymentMethod: 'Carte bancaire' },

    // ── Septembre 2026
    { id: 'EXP-013', label: 'Courses alimentaires', category: 'Alimentation', amount: 73.2, date: '2026-09-28', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-014', label: 'Restaurant', category: 'Restaurants', amount: 41.5, date: '2026-09-21', paymentMethod: 'Carte bancaire' },

    // ── 2025 (pour la comparaison annuelle du graphique d'évolution)
    { id: 'EXP-101', label: 'Loyer', category: 'Logement', amount: 900, date: '2025-09-05', paymentMethod: 'Virement' },
    { id: 'EXP-102', label: 'Courses', category: 'Alimentation', amount: 210.4, date: '2025-09-14', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-103', label: 'Loyer', category: 'Logement', amount: 900, date: '2025-10-05', paymentMethod: 'Virement' },
    { id: 'EXP-104', label: 'Navigo', category: 'Transport', amount: 84.1, date: '2025-10-04', paymentMethod: 'Prélèvement' },
    { id: 'EXP-105', label: 'Loyer', category: 'Logement', amount: 900, date: '2025-11-05', paymentMethod: 'Virement' },
    { id: 'EXP-106', label: 'Restaurant', category: 'Restaurants', amount: 64.5, date: '2025-11-16', paymentMethod: 'Carte bancaire' },
    { id: 'EXP-107', label: 'Loyer', category: 'Logement', amount: 900, date: '2025-12-05', paymentMethod: 'Virement' },
    { id: 'EXP-108', label: 'Cadeaux', category: 'Loisirs', amount: 180, date: '2025-12-20', paymentMethod: 'Carte bancaire' },
];

interface ExpenseFilters {
    month?: string;
    category?: ExpenseCategory;
}

export function getExpenses(filters: ExpenseFilters = {}): Expense[] {
    return expenses
        .filter((expense) => {
            const matchesMonth = !filters.month || expense.date.startsWith(filters.month);
            const matchesCategory = !filters.category || expense.category === filters.category;
            return matchesMonth && matchesCategory;
        })
        .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Résumé d'un mois. Si `category` est fourni, le résumé ne porte que sur cette catégorie
 * (utilisé par le dashboard et le tool getExpenses, pas par l'analyse mensuelle).
 */
export function getExpenseSummary(month: string, category?: ExpenseCategory): ExpenseSummary {
    const monthlyExpenses = getExpenses({ month, category });

    const total = monthlyExpenses.reduce((sum, expense) => sum + expense.amount, 0);

    const totalsByCategory = new Map<ExpenseCategory, number>();
    for (const expense of monthlyExpenses) {
        const previousTotal = totalsByCategory.get(expense.category) ?? 0;
        totalsByCategory.set(expense.category, previousTotal + expense.amount);
    }

    return {
        month,
        total: Number(total.toFixed(2)),
        count: monthlyExpenses.length,
        average:
            monthlyExpenses.length > 0 ? Number((total / monthlyExpenses.length).toFixed(2)) : 0,
        categoryTotals: Array.from(totalsByCategory, ([category, amount]) => ({
            category,
            total: Number(amount.toFixed(2)),
        })).sort((a, b) => b.total - a.total),
    };
}