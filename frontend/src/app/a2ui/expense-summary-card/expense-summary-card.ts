import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { A2UI_RENDERER_CONFIG, A2uiRendererService, SurfaceComponent } from '@a2ui/angular/v0_9';
import type { AngularToolCall, ToolRenderer } from '@copilotkit/angular';

import type { ExpenseSummary } from '../../domain/expense.model';
import { createExpenseSurfaceMessages } from './expense-surface.messages';

type GetExpensesArgs = { month?: string; category?: string };

@Component({
  selector: 'app-expense-summary-card',
  imports: [SurfaceComponent],
  styleUrl: './expense-summary-card.scss',
  templateUrl: './expense-summary-card.html',
})
export class ExpenseSummaryCard implements ToolRenderer<GetExpensesArgs> {
  readonly toolCall = input.required<AngularToolCall<GetExpensesArgs>>();

  private readonly renderer = inject(A2uiRendererService);
  private readonly config = inject(A2UI_RENDERER_CONFIG);

  protected readonly surfaceId = `expense-summary-${crypto.randomUUID()}`;
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      const call = this.toolCall();
      if (call.status !== 'complete' || this.ready() || this.failed()) return;

      const summary = this.parseSummary(call.result);
      if (!summary) {
        this.failed.set(true);
        return;
      }

      this.renderer.processMessages(
        createExpenseSurfaceMessages(
          this.surfaceId,
          this.config.catalogs[0].id,
          summary,
          call.args?.category,
        ),
      );
      this.ready.set(true);
    });

    // Les actions sont gérées par ExpenseUiActionsService : la carte nettoie seulement sa surface.
    inject(DestroyRef).onDestroy(() => {
      this.renderer.surfaceGroup.deleteSurface(this.surfaceId);
    });
  }

  private parseSummary(result: unknown): ExpenseSummary | null {
    try {
      const data = typeof result === 'string' ? JSON.parse(result) : result;
      return (data as { summary?: ExpenseSummary })?.summary ?? null;
    } catch {
      return null;
    }
  }
}