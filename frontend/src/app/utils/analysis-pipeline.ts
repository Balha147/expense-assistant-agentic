export type StepState = 'pending' | 'running' | 'done' | 'failed' | 'skipped';

/** Ids = ceux des createStep du workflow backend. Ne pas les renommer d'un seul côté. */
export const ANALYSIS_PIPELINE = [
  { id: 'fetch-transactions', label: 'Transactions', description: 'Lecture des dépenses du mois' },
  { id: 'categorize', label: 'Catégories', description: "Vérification des catégories par l'IA" },
  { id: 'analyze', label: 'Analyse', description: 'Calcul des statistiques' },
  { id: 'report', label: 'Rapport', description: "Interprétation et rédaction par l'IA" },
  { id: 'save-report', label: 'Sauvegarde', description: 'Enregistrement du rapport' },
] as const;

const KNOWN_STATES = ['done', 'running', 'failed', 'skipped'] as const;

export function buildPipeline(steps: Record<string, string>) {
  return ANALYSIS_PIPELINE.map((step) => ({
    ...step,
    state: (KNOWN_STATES.find((s) => s === steps[step.id]) ?? 'pending') as StepState,
  }));
}