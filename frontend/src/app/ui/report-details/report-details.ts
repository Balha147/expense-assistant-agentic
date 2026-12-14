import { CurrencyPipe, DecimalPipe, DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { marked } from 'marked';

import { monthLabel } from '../../a2ui/expense-summary-card/expense-surface.messages';
import { ExpensesFacade } from '../../application/expenses.facade';
import { ExpenseAnalysisReport } from '../../domain/expense-report.model';
import { API_URL } from '../../app.config';
import { ReportCharts } from '../report-charts/report-charts';

type StoredReport = ExpenseAnalysisReport & { createdAt: string };

@Component({
  imports: [CurrencyPipe, DecimalPipe, DatePipe, RouterLink, ReportCharts],
  selector: 'app-report-stats-page',
  styleUrl: './report-details.scss',
  templateUrl: './report-details.html',
})
export class ReportDetails {
  readonly id = input.required<string>();

  private readonly facade = inject(ExpensesFacade);
  private readonly router = inject(Router);

  protected readonly resource = httpResource<{ data: StoredReport }>(
    () => `${API_URL}/reports/${encodeURIComponent(this.id())}`,
  );

  protected readonly report = computed(() => this.resource.value()?.data);

  protected readonly title = computed(() => {
    const r = this.report();
    return r ? monthLabel(r.month) : '';
  });

  protected readonly previousTitle = computed(() => {
    const r = this.report();
    return r ? monthLabel(r.stats.previousMonth) : '';
  });

  protected readonly reportHtml = computed(() => {
    const r = this.report();
    return r ? (marked.parse(r.report, { async: false }) as string) : '';
  });

  protected openInDashboard(): void {
    const r = this.report();
    if (!r) return;
    this.facade.setMonth(r.month);
    this.facade.setCategory('');
    void this.router.navigateByUrl('/');
  }
}