import { DestroyRef, inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { A2uiRendererService } from '@a2ui/angular/v0_9';
import type { A2uiClientAction } from '@a2ui/web_core/v0_9';

import { ExpensesFacade } from '../application/expenses.facade';

const REPORT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Point d'entrée UNIQUE des actions A2UI de l'application.
 * Les cartes déclarent des événements (nom + contexte) ; ce service décide de ce qu'ils font.
 * Le contexte vient d'un message A2UI : il est toujours validé ici.
 */
@Service()
export class ExpenseUiActionsService {
    private readonly router = inject(Router);
    private readonly renderer = inject(A2uiRendererService);
    private readonly facade = inject(ExpensesFacade);

    constructor() {
        const subscription = this.renderer.surfaceGroup.onAction.subscribe(
            (action: A2uiClientAction) => this.handle(action),
        );
        inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    }

    private handle(action: A2uiClientAction): void {
        switch (action.name) {
            case 'openReportStats':
                this.openReportStats(action.context['reportId']);
                break;
            case 'showInDashboard':
                this.showInDashboard(action.context['month'], action.context['category']);
                break;
        }
    }

    private openReportStats(reportId: unknown): void {
        if (typeof reportId !== 'string' || !REPORT_ID.test(reportId)) {
            console.warn('[UI] openReportStats ignoré : reportId invalide', reportId);
            return;
        }
        // Tableau de segments : Angular encode chaque segment.
        void this.router.navigate(['/reports', reportId, 'stats']);
    }

    private showInDashboard(month: unknown, category: unknown): void {
        if (typeof month !== 'string') {
            console.warn('[UI] showInDashboard ignoré : mois invalide', month);
            return;
        }
        // La façade rejette les valeurs invalides (mois mal formé, catégorie inconnue).
        this.facade.setMonth(month);
        this.facade.setCategory(typeof category === 'string' ? category : '');
        // Utile si l'action vient d'une carte affichée alors qu'on est sur la page de détail.
        void this.router.navigateByUrl('/');
    }
}