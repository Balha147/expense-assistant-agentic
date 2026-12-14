import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { A2UI_RENDERER_CONFIG, A2uiRendererService, SurfaceComponent } from '@a2ui/angular/v0_9';
import type { AngularToolCall, ToolRenderer } from '@copilotkit/angular';

import { createReportSurfaceMessages } from './expense-report.messages';
import { ExpenseAnalysisReport } from '../../domain/expense-report.model';
import { monthLabel } from '../expense-summary-card/expense-surface.messages';

type AnalysisArgs = { inputData?: { month?: string } };

@Component({
  selector: 'app-expense-report-card',
  imports: [SurfaceComponent],
  templateUrl: './expense-report-card.html',
  styleUrl: './expense-report-card.scss'
})
export class ExpenseReportCard implements ToolRenderer<AnalysisArgs> {
  readonly toolCall = input.required<AngularToolCall<AnalysisArgs>>();

  private readonly renderer = inject(A2uiRendererService);
  private readonly config = inject(A2UI_RENDERER_CONFIG);

  protected readonly surfaceId = `expense-report-${crypto.randomUUID()}`;
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      const call = this.toolCall();
      if (call.status !== 'complete' || this.ready() || this.failed()) return;

      const report = this.parseReport(call.result);
      if (!report) {
        this.failed.set(true);
        return;
      }

      this.renderer.processMessages(
        createReportSurfaceMessages(this.surfaceId, this.config.catalogs[0].id, report),
      );
      this.ready.set(true);
    });

    inject(DestroyRef).onDestroy(() => {
      this.renderer.surfaceGroup.deleteSurface(this.surfaceId);
    });
  }

  protected monthText(): string {
    const month = this.toolCall().args?.inputData?.month;
    return month ? monthLabel(month) : 'vos dépenses';
  }

  /** Le résultat du workflow arrive enveloppé : { result: {...}, runId }. */
  private parseReport(result: unknown): ExpenseAnalysisReport | null {
    try {
      const data = typeof result === 'string' ? JSON.parse(result) : result;
      const payload = ((data as { result?: unknown } | null)?.result ?? data) as
        | Partial<ExpenseAnalysisReport>
        | undefined;

      return payload?.stats?.summary &&
        Array.isArray(payload.stats.variations) &&
        typeof payload.report === 'string'
        ? (payload as ExpenseAnalysisReport)
        : null;
    } catch {
      return null;
    }
  }
}