import { httpResource } from '@angular/common/http';
import { Component, computed, input, signal } from '@angular/core';
import type { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { ExpenseAnalysisReport } from '../../domain/expense-report.model';
import { monthLabel, eur } from '../../a2ui/expense-summary-card/expense-surface.messages';
import { API_URL } from '../../app.config';
import { MonthlyTotalsResponse, PaymentMethodsResponse } from '../../domain/expense-charts.model';


const PALETTE = [
  '#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777',
];

const MONTH_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString('fr-FR', { month: 'short' }),
);

const YEARS_BACK = 3;

/** Part (en %) d'une valeur dans le total d'un jeu de données. */
function percentOf(value: number, data: readonly unknown[]): string {
  const total = data.reduce<number>((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
  return total > 0 ? `${Math.round((value / total) * 100)} %` : '0 %';
}

@Component({
  selector: 'app-report-charts',
  imports: [BaseChartDirective],
  styleUrl: './report-charts.scss',
  templateUrl: './report-charts.html',
})
export class ReportCharts {
  /** Mois du rapport, format YYYY-MM. */
  readonly month = input.required<string>();
  readonly stats = input.required<ExpenseAnalysisReport['stats']>();

  // ── Graphique 1 : évolution mensuelle (année + année de comparaison optionnelle)
  protected readonly year = signal<number | null>(null);
  protected readonly compareYear = signal<number | null>(null);

  private readonly reportYear = computed(() => Number(this.month().slice(0, 4)));
  protected readonly selectedYear = computed(() => this.year() ?? this.reportYear());

  protected readonly yearOptions = computed(() =>
    Array.from({ length: YEARS_BACK + 1 }, (_, i) => this.reportYear() - i),
  );
  protected readonly compareOptions = computed(() =>
    this.yearOptions().filter((y) => y !== this.selectedYear()),
  );

  protected readonly yearResource = httpResource<MonthlyTotalsResponse>(
    () => `${API_URL}/expenses/monthly-totals?year=${this.selectedYear()}`,
  );

  protected readonly compareResource = httpResource<MonthlyTotalsResponse>(() => {
    const year = this.compareYear();
    return year ? `${API_URL}/expenses/monthly-totals?year=${year}` : undefined;
  });

  protected readonly paymentResource = httpResource<PaymentMethodsResponse>(
    () => `${API_URL}/expenses/payment-methods?month=${encodeURIComponent(this.month())}`,
  );

  protected readonly compareHasData = computed(() => {
    const data = this.compareResource.value()?.data;
    return !!data && data.months.some((m) => m.total !== null);
  });

  protected readonly lineData = computed<ChartData<'line'>>(() => {
    const datasets: ChartData<'line'>['datasets'] = [];

    const main = this.yearResource.value()?.data;
    datasets.push({
      label: String(this.selectedYear()),
      data: main?.months.map((m) => m.total) ?? [],
      borderColor: PALETTE[0],
      backgroundColor: `${PALETTE[0]}33`,
      fill: true,
      tension: 0.3,
      spanGaps: false,
    });

    const compare = this.compareResource.value()?.data;
    const compareYear = this.compareYear();
    if (compare && compareYear) {
      datasets.push({
        label: String(compareYear),
        data: compare.months.map((m) => m.total),
        borderColor: PALETTE[2],
        backgroundColor: `${PALETTE[2]}33`,
        borderDash: [6, 4],
        tension: 0.3,
        spanGaps: false,
      });
    }

    return { labels: MONTH_LABELS, datasets };
  });

  // ── Graphique 2 : répartition par catégorie (snapshot du rapport)
  protected readonly categoryData = computed<ChartData<'doughnut'>>(() => {
    const totals = this.stats().summary.categoryTotals;
    return {
      labels: totals.map((c) => c.category),
      datasets: [
        {
          data: totals.map((c) => c.total),
          backgroundColor: totals.map((_, i) => PALETTE[i % PALETTE.length]),
        },
      ],
    };
  });

  // ── Graphique 3 : comparaison avec le mois précédent (snapshot du rapport)
  protected readonly comparisonData = computed<ChartData<'bar'>>(() => {
    const s = this.stats();
    return {
      labels: s.variations.map((v) => v.category),
      datasets: [
        {
          label: monthLabel(s.previousMonth),
          data: s.variations.map((v) => v.previous),
          backgroundColor: '#94a3b8',
        },
        {
          label: monthLabel(s.month),
          data: s.variations.map((v) => v.current),
          backgroundColor: PALETTE[0],
        },
      ],
    };
  });

  // ── Graphique 4 : moyens de paiement
  protected readonly paymentData = computed<ChartData<'pie'>>(() => {
    const methods = (this.paymentResource.value()?.data.methods ?? []).filter((m) => m.total > 0);
    return {
      labels: methods.map((m) => m.method),
      datasets: [
        {
          data: methods.map((m) => m.total),
          backgroundColor: methods.map((_, i) => PALETTE[i % PALETTE.length]),
        },
      ],
    };
  });

  protected readonly hasPaymentData = computed(
    () => (this.paymentData().datasets[0]?.data.length ?? 0) > 0,
  );

  // ── Options
  protected readonly lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            `${ctx.dataset.label} : ${ctx.parsed.y == null ? '—' : eur(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (value) => eur(Number(value)) } },
    },
  };

  protected readonly doughnutOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            `${ctx.label} : ${eur(ctx.parsed)} (${percentOf(ctx.parsed, ctx.dataset.data)})`,
        },
      },
    },
  };

  protected readonly barOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label} : ${eur(ctx.parsed.y ?? 0)}`,
        },
      },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (value) => eur(Number(value)) } },
    },
  };

  protected readonly pieOptions: ChartOptions<'pie'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            `${ctx.label} : ${eur(ctx.parsed)} (${percentOf(ctx.parsed, ctx.dataset.data)})`,
        },
      },
    },
  };

  // ── Handlers
  protected onYearChange(event: Event): void {
    const year = Number((event.target as HTMLSelectElement).value);
    this.year.set(year);
    // L'année de comparaison ne peut pas être identique à l'année principale.
    if (this.compareYear() === year) this.compareYear.set(null);
  }

  protected onCompareChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.compareYear.set(value ? Number(value) : null);
  }

  protected readonly previousLabel = computed(() => monthLabel(this.stats().previousMonth));
  protected readonly currentLabel = computed(() => monthLabel(this.stats().month));
}