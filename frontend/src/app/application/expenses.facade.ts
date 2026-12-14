import { computed, Service, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';

import {
    EXPENSE_CATEGORIES,
    type ExpenseCategory,
    type ExpensesResponse,
    type ExpenseSummaryResponse,
} from '../domain/expense.model';
import { API_URL } from '../app.config';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function getCurrentMonth(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
}

@Service()
export class ExpensesFacade {
    readonly month = signal(getCurrentMonth());
    readonly category = signal<ExpenseCategory | ''>('');

    private readonly query = computed(() => {
        const params = new URLSearchParams({ month: this.month() });
        const category = this.category();
        if (category) {
            params.set('category', category);
        }
        return params.toString();
    });

    private readonly expensesResource = httpResource<ExpensesResponse>(
        () => `${API_URL}/expenses?${this.query()}`,
    );

    private readonly summaryResource = httpResource<ExpenseSummaryResponse>(
        () => `${API_URL}/expenses/summary?${this.query()}`,
    );

    readonly expenses = computed(() => this.expensesResource.value()?.data ?? []);
    readonly summary = computed(() => this.summaryResource.value()?.data);

    readonly isLoading = computed(
        () => this.expensesResource.isLoading() || this.summaryResource.isLoading(),
    );

    readonly error = computed(() => this.expensesResource.error() ?? this.summaryResource.error());

    /** Ignore tout mois invalide (champ vidé, valeur venant d'un message A2UI, etc.). */
    setMonth(month: string): void {
        if (MONTH_PATTERN.test(month)) {
            this.month.set(month);
        }
    }

    /** Ignore toute catégorie inconnue ; '' = toutes les catégories. */
    setCategory(category: string): void {
        if (category === '') {
            this.category.set('');
        } else if ((EXPENSE_CATEGORIES as readonly string[]).includes(category)) {
            this.category.set(category as ExpenseCategory);
        }
    }

    reload(): void {
        this.expensesResource.reload();
        this.summaryResource.reload();
    }
}