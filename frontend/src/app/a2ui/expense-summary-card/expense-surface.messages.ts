import type { A2uiMessage } from '@a2ui/web_core/v0_9';
import type { ExpenseSummary } from '../../domain/expense.model';

export const eur = (value: number): string =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(value);

export const monthLabel = (month: string): string => {
  const [year, m] = month.split('-').map(Number);
  const label = new Date(year, m - 1, 1).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export const CATEGORY_ICONS: Record<string, string> = {
  Logement: 'home',
  Alimentation: 'shoppingCart',
  Restaurants: 'star',
  Transport: 'locationOn',
  Loisirs: 'event',
  Santé: 'favorite',
  Abonnements: 'payment',
};

export function createExpenseSurfaceMessages(
  surfaceId: string,
  catalogId: string,
  summary: ExpenseSummary,
  category?: string,
): A2uiMessage[] {
  return [
    { version: 'v0.9', createSurface: { surfaceId, catalogId } },
    {
      version: 'v0.9',
      updateComponents: {
        surfaceId,
        components: [
          { id: 'root', component: 'Card', child: 'content' },
          { id: 'content', component: 'Column', children: ['header', 'stats', 'div', 'list', 'actions'] },

          { id: 'header', component: 'Column', children: ['title', 'subtitle'] },
          { id: 'title', component: 'Text', variant: 'h3', text: { path: '/summary/title' } },
          { id: 'subtitle', component: 'Text', variant: 'caption', text: { path: '/summary/subtitle' } },

          { id: 'stats', component: 'Row', align: 'stretch', children: ['t-total', 't-count', 't-avg'] },

          { id: 't-total', component: 'Card', weight: 2, child: 't-total-col' },
          { id: 't-total-col', component: 'Column', children: ['t-total-l', 't-total-v'] },
          { id: 't-total-l', component: 'Text', variant: 'caption', text: 'Total' },
          { id: 't-total-v', component: 'Text', variant: 'h4', text: { path: '/summary/total' } },

          { id: 't-count', component: 'Card', weight: 1, child: 't-count-col' },
          { id: 't-count-col', component: 'Column', children: ['t-count-l', 't-count-v'] },
          { id: 't-count-l', component: 'Text', variant: 'caption', text: 'Transactions' },
          { id: 't-count-v', component: 'Text', variant: 'h4', text: { path: '/summary/count' } },

          { id: 't-avg', component: 'Card', weight: 1, child: 't-avg-col' },
          { id: 't-avg-col', component: 'Column', children: ['t-avg-l', 't-avg-v'] },
          { id: 't-avg-l', component: 'Text', variant: 'caption', text: 'Moyenne' },
          { id: 't-avg-v', component: 'Text', variant: 'h4', text: { path: '/summary/average' } },

          { id: 'div', component: 'Divider' },

          { id: 'list', component: 'Column', children: { componentId: 'item-row', path: '/summary/items' } },
          {
            id: 'item-row',
            component: 'Row',
            align: 'center',
            children: ['item-icon', 'item-name', 'item-share', 'item-amount'],
          },
          { id: 'item-icon', component: 'Icon', name: { path: 'icon' } },
          { id: 'item-name', component: 'Text', weight: 1, text: { path: 'category' } },
          { id: 'item-share', component: 'Text', variant: 'caption', text: { path: 'share' } },
          { id: 'item-amount', component: 'Text', variant: 'h5', text: { path: 'amount' } },

          { id: 'actions', component: 'Row', justify: 'end', children: ['btn-dashboard'] },
          {
            id: 'btn-dashboard',
            component: 'Button',
            variant: 'primary',
            child: 'btn-dashboard-label',
            action: {
              event: {
                name: 'showInDashboard',
                context: { month: summary.month, category: category ?? '', surfaceId },
              },
            },
          },
          { id: 'btn-dashboard-label', component: 'Text', text: 'Afficher dans le tableau de bord' },
        ],
      },
    },
    {
      version: 'v0.9',
      updateDataModel: {
        surfaceId,
        path: '/summary',
        value: {
          title: 'Résumé des dépenses',
          // Indique que la carte est filtrée quand une catégorie est demandée.
          subtitle: category
            ? `${monthLabel(summary.month)} · ${category}`
            : monthLabel(summary.month),
          total: eur(summary.total),
          count: String(summary.count),
          average: eur(summary.average),
          items: summary.categoryTotals.map((c) => ({
            icon: CATEGORY_ICONS[c.category] ?? 'info',
            category: c.category,
            share:
              summary.total > 0 ? `${Math.round((c.total / summary.total) * 100)} %` : '0 %',
            amount: eur(c.total),
          })),
        },
      },
    },
  ];
}