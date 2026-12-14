import { Routes } from '@angular/router';
import { ExpensesPage } from './ui/expenses-page/expenses-page';

export const routes: Routes = [
    { path: '', component: ExpensesPage },
    {
        path: 'reports/:id/stats',
        loadComponent: () => import('./ui/report-details/report-details').then(m => m.ReportDetails),
    },
];
