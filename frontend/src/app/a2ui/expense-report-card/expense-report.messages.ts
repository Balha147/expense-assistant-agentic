import type { A2uiMessage } from '@a2ui/web_core/v0_9';
import type { ExpenseAnalysisReport } from '../../domain/expense-report.model';
import { CATEGORY_ICONS, eur, monthLabel } from '../expense-summary-card/expense-surface.messages';

// Avec signe : pour le total, où le signe est utile.
const percent = new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
});

// Sans signe : pour les variations, où la flèche porte déjà le sens.
const absPercent = new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});

const formatDelta = (p: number | null): string => {
    if (p === null) return 'Nouveau';
    if (p === 0) return 'Stable';
    return `${p > 0 ? '▲' : '▼'} ${absPercent.format(Math.abs(p) / 100)}`;
};

/** Découpe le rapport Markdown sur les titres "## ". */
function splitReport(markdown: string): { title: string; body: string }[] {
    const parts = markdown.split(/^##\s+/m).slice(1);
    if (parts.length === 0) {
        return [{ title: 'Rapport', body: markdown.trim() }];
    }
    return parts.map((part) => {
        const [title, ...rest] = part.split('\n');
        return { title: title.trim(), body: rest.join('\n').trim() };
    });
}

export function createReportSurfaceMessages(
    surfaceId: string,
    catalogId: string,
    report: ExpenseAnalysisReport,
): A2uiMessage[] {
    const { stats, categoryCheck } = report;
    const hasUnusual = stats.unusualExpenses.length > 0;
    const hasChecks = categoryCheck.inconsistent.length > 0;

    return [
        { version: 'v0.9', createSurface: { surfaceId, catalogId } },
        {
            version: 'v0.9',
            updateComponents: {
                surfaceId,
                components: [
                    { id: 'root', component: 'Card', child: 'content' },
                    {
                        id: 'content',
                        component: 'Column',
                        children: [
                            'header',
                            'stats',
                            'div-1',
                            'var-title',
                            'var-list',
                            // Sections affichées seulement si elles ont du contenu
                            ...(hasUnusual ? ['un-title', 'un-list'] : []),
                            ...(hasChecks ? ['ck-title', 'ck-list'] : []),
                            'div-2',
                            'rp-title',
                            'rp-list',
                            'actions',
                        ],
                    },

                    // ── En-tête
                    { id: 'header', component: 'Column', children: ['title', 'subtitle'] },
                    { id: 'title', component: 'Text', variant: 'h3', text: { path: '/analysis/title' } },
                    { id: 'subtitle', component: 'Text', variant: 'caption', text: { path: '/analysis/subtitle' } },

                    // ── Trois chiffres clés
                    { id: 'stats', component: 'Row', align: 'stretch', children: ['s-total', 's-delta', 's-count'] },

                    { id: 's-total', component: 'Card', weight: 2, child: 's-total-col' },
                    { id: 's-total-col', component: 'Column', children: ['s-total-l', 's-total-v'] },
                    { id: 's-total-l', component: 'Text', variant: 'caption', text: 'Total' },
                    { id: 's-total-v', component: 'Text', variant: 'h4', text: { path: '/analysis/total' } },

                    { id: 's-delta', component: 'Card', weight: 1, child: 's-delta-col' },
                    { id: 's-delta-col', component: 'Column', children: ['s-delta-l', 's-delta-v'] },
                    { id: 's-delta-l', component: 'Text', variant: 'caption', text: 'Évolution' },
                    { id: 's-delta-v', component: 'Text', variant: 'h4', text: { path: '/analysis/delta' } },

                    { id: 's-count', component: 'Card', weight: 1, child: 's-count-col' },
                    { id: 's-count-col', component: 'Column', children: ['s-count-l', 's-count-v'] },
                    { id: 's-count-l', component: 'Text', variant: 'caption', text: 'Transactions' },
                    { id: 's-count-v', component: 'Text', variant: 'h4', text: { path: '/analysis/count' } },

                    { id: 'div-1', component: 'Divider' },

                    // ── Variations par catégorie
                    { id: 'var-title', component: 'Text', variant: 'h5', text: 'Évolution par catégorie' },
                    { id: 'var-list', component: 'Column', children: { componentId: 'var-row', path: '/analysis/variations' } },
                    { id: 'var-row', component: 'Row', align: 'center', children: ['var-icon', 'var-name', 'var-amount', 'var-delta'] },
                    { id: 'var-icon', component: 'Icon', name: { path: 'icon' } },
                    { id: 'var-name', component: 'Text', weight: 1, text: { path: 'category' } },
                    { id: 'var-amount', component: 'Text', text: { path: 'amount' } },
                    { id: 'var-delta', component: 'Text', variant: 'caption', text: { path: 'delta' } },

                    // ── Dépenses inhabituelles (conditionnel)
                    ...(hasUnusual
                        ? [
                            { id: 'un-title', component: 'Text', variant: 'h5', text: 'Dépenses inhabituelles' },
                            { id: 'un-list', component: 'Column', children: { componentId: 'un-row', path: '/analysis/unusual' } },
                            { id: 'un-row', component: 'Row', align: 'center', children: ['un-icon', 'un-body', 'un-amount'] },
                            { id: 'un-icon', component: 'Icon', name: { path: 'icon' } },
                            { id: 'un-body', component: 'Column', weight: 1, children: ['un-label', 'un-note'] },
                            { id: 'un-label', component: 'Text', text: { path: 'label' } },
                            { id: 'un-note', component: 'Text', variant: 'caption', text: { path: 'note' } },
                            { id: 'un-amount', component: 'Text', variant: 'h5', text: { path: 'amount' } },
                        ]
                        : []),

                    // ── Catégories à vérifier (conditionnel)
                    ...(hasChecks
                        ? [
                            { id: 'ck-title', component: 'Text', variant: 'h5', text: 'Catégories à vérifier' },
                            { id: 'ck-list', component: 'Column', children: { componentId: 'ck-row', path: '/analysis/checks' } },
                            { id: 'ck-row', component: 'Row', align: 'center', children: ['ck-icon', 'ck-body'] },
                            { id: 'ck-icon', component: 'Icon', name: { path: 'icon' } },
                            { id: 'ck-body', component: 'Column', weight: 1, children: ['ck-label', 'ck-change'] },
                            { id: 'ck-label', component: 'Text', text: { path: 'label' } },
                            { id: 'ck-change', component: 'Text', variant: 'caption', text: { path: 'change' } },
                        ]
                        : []),

                    { id: 'div-2', component: 'Divider' },

                    // ── Rapport rédigé (Markdown découpé par section)
                    { id: 'rp-title', component: 'Text', variant: 'h5', text: 'Rapport' },
                    { id: 'rp-list', component: 'Column', children: { componentId: 'rp-section', path: '/analysis/sections' } },
                    { id: 'rp-section', component: 'Column', children: ['rp-section-title', 'rp-section-body'] },
                    { id: 'rp-section-title', component: 'Text', variant: 'caption', text: { path: 'title' } },
                    { id: 'rp-section-body', component: 'Text', text: { path: 'body' } },

                    // ── Action
                    { id: 'actions', component: 'Row', justify: 'end', children: ['btn-stats'] },
                    {
                        id: 'btn-stats',
                        component: 'Button',
                        variant: 'primary',
                        child: 'btn-stats-label',
                        action: {
                            event: {
                                name: 'openReportStats',
                                context: { reportId: report.reportId, surfaceId },
                            },
                        },
                    },
                    { id: 'btn-stats-label', component: 'Text', text: 'Voir les statistiques détaillées' },
                ],
            },
        },
        {
            version: 'v0.9',
            updateDataModel: {
                surfaceId,
                path: '/analysis',
                value: {
                    title: 'Analyse mensuelle',
                    subtitle: `${monthLabel(report.month)} · comparé à ${monthLabel(stats.previousMonth)}`,
                    total: eur(stats.summary.total),
                    delta:
                        stats.totalDeltaPercent === null
                            ? '—'
                            : percent.format(stats.totalDeltaPercent / 100),
                    count: String(stats.summary.count),
                    variations: stats.variations.map((v) => ({
                        icon: CATEGORY_ICONS[v.category] ?? 'info',
                        category: v.category,
                        amount: eur(v.current),
                        delta: formatDelta(v.deltaPercent),
                    })),
                    unusual: stats.unusualExpenses.map((e) => ({
                        icon: 'warning',
                        label: e.label,
                        note: `${e.category} · moyenne habituelle ${eur(e.previousCategoryAverage)}`,
                        amount: eur(e.amount),
                    })),
                    checks: categoryCheck.inconsistent.map((c) => ({
                        icon: 'info',
                        label: c.label,
                        change: `${c.currentCategory} → ${c.suggestedCategory} (suggestion)`,
                    })),
                    sections: splitReport(report.report),
                },
            },
        },
    ];
}