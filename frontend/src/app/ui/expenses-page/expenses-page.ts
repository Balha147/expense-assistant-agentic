import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ExpensesFacade } from '../../application/expenses.facade';
import { EXPENSE_CATEGORIES } from '../../domain/expense.model';

@Component({
  imports: [CurrencyPipe, DatePipe],
  selector: 'app-expenses-page',
  styleUrl: './expenses-page.scss',
  templateUrl: './expenses-page.html',
})
export class ExpensesPage {
  readonly facade = inject(ExpensesFacade);
  readonly categories = EXPENSE_CATEGORIES;

  onMonthChange(event: Event): void {
    // Champ vidé : la façade ignore la valeur, le mois précédent est conservé.
    this.facade.setMonth((event.target as HTMLInputElement).value);
  }

  onCategoryChange(event: Event): void {
    this.facade.setCategory((event.target as HTMLSelectElement).value);
  }
}