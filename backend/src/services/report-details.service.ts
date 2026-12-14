import { randomUUID } from 'node:crypto';
import type { ExpenseCategory } from '../models/expense.model.js';
import type { AnalysisStats } from './analysis.service.js';

export interface StoredReport {
    reportId: string;
    createdAt: string; // ISO
    month: string;
    stats: AnalysisStats;
    categoryCheck: {
        checkedCount: number;
        // true si la vérification des catégories n'a pas pu être effectuée
        skipped?: boolean;
        inconsistent: {
            id: string;
            label: string;
            currentCategory: ExpenseCategory;
            suggestedCategory: ExpenseCategory;
        }[];
    };
    findings: string;
    report: string; // Markdown
}

const MAX_REPORTS = 200;
const reports = new Map<string, StoredReport>();

/**
 * Conserve un instantané immuable du résultat du workflow.
 * En mémoire : perdu au redémarrage du serveur. À remplacer par une base de données
 * (et à scoper par utilisateur) dès que l'application devient multi-utilisateur.
 */
export function saveReport(data: Omit<StoredReport, 'reportId' | 'createdAt'>): StoredReport {
    const stored: StoredReport = {
        ...data,
        reportId: randomUUID(),
        createdAt: new Date().toISOString(),
    };

    reports.set(stored.reportId, stored);

    // Évite une croissance illimitée : une Map conserve l'ordre d'insertion.
    if (reports.size > MAX_REPORTS) {
        const oldest = reports.keys().next().value;
        if (oldest) reports.delete(oldest);
    }

    return stored;
}

export function getReport(reportId: string): StoredReport | undefined {
    return reports.get(reportId);
}