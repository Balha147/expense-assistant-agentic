import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../models/expense.model.js';
import { getExpenses } from '../services/expense.service.js';
import { analysisStatsSchema, computeAnalysis } from '../services/analysis.service.js';
import { checkExpenseCategories } from '../services/category-check.service.js';
import {
    startProgress,
    trackStep,
    trackStepWithFallback,
} from '../services/analysis-progress.service.js';
import { saveReport } from '../services/report-details.service.js';
import { reportAgent } from '../agent/report-agent.js';
import { asPromptData } from '../utils/prompt.js';

const categorySchema = z.enum(EXPENSE_CATEGORIES);

const monthSchema = z.string().regex(
    /^\d{4}-(0[1-9]|1[0-2])$/,
    'Le mois doit respecter le format YYYY-MM',
);

// La langue est déterminée par l'Expense Agent et transmise au workflow.
// Pas de texte libre : elle est injectée dans un prompt.
const languageSchema = z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z -]{1,29}$/, 'Langue invalide.');

const expenseSchema = z.object({
    id: z.string(),
    label: z.string(),
    category: categorySchema,
    amount: z.number(),
    date: z.string(),
    paymentMethod: z.enum(PAYMENT_METHODS),
});

const categoryCheckSchema = z.object({
    checkedCount: z.number(),
    // true si la vérification n'a pas pu être effectuée (fallback).
    skipped: z.boolean().default(false),
    inconsistent: z.array(
        z.object({
            id: z.string(),
            label: z.string(),
            currentCategory: categorySchema,
            suggestedCategory: categorySchema,
        }),
    ),
});

// Sortie structurée du Report Agent.
// Schéma volontairement souple : les bornes (3-5 constats, 2-4 sections) sont
// appliquées en code (normalizeInterpretation), car le LLM ne les respecte pas toujours.
const interpretationSchema = z.object({
    findings: z.array(z.string()),
    sections: z.array(
        z.object({
            title: z.string(),
            body: z.string(),
        }),
    ),
});

type Interpretation = z.infer<typeof interpretationSchema>;

const MAX_FINDINGS = 5;
const MAX_SECTIONS = 4;
const MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 2_000;

function normalizeInterpretation(raw: Interpretation): Interpretation | null {
    const findings = raw.findings
        .map((f) => f.trim())
        .filter((f) => f.length > 0)
        .slice(0, MAX_FINDINGS);

    const sections = raw.sections
        .map((s) => ({ title: s.title.trim(), body: s.body.trim() }))
        .filter((s) => s.title.length > 0 && s.body.length > 0)
        .slice(0, MAX_SECTIONS);

    // Il faut au moins un constat et une section pour produire un rapport exploitable.
    return findings.length > 0 && sections.length > 0 ? { findings, sections } : null;
}

/**
 * Erreur de quota / limite de débit (HTTP 429).
 * Inutile de réessayer immédiatement : cela consommerait du quota pour rien.
 */
function isRateLimitError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;

    const { statusCode, message } = error as { statusCode?: unknown; message?: unknown };

    return (
        statusCode === 429 ||
        (typeof message === 'string' && /quota|RESOURCE_EXHAUSTED|rate limit/i.test(message))
    );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Structure utilisée pour sauvegarder le rapport.
// On ne stocke pas la langue dans StoredReport.
const analysisResultSchema = z.object({
    month: monthSchema,
    stats: analysisStatsSchema,
    categoryCheck: categoryCheckSchema,
    findings: z.string(),
    report: z.string(),
});

const finalResultSchema = analysisResultSchema.extend({
    reportId: z.string(),
});

// Schéma interne utilisé pour transmettre la langue jusqu'à saveStep.
const saveStepInputSchema = analysisResultSchema.extend({
    language: languageSchema,
});

// Schémas intermédiaires : chaque étape reçoit la sortie de la précédente.
const fetchOutputSchema = z.object({
    month: monthSchema,
    language: languageSchema,
    expenses: z.array(expenseSchema),
});

const categorizeOutputSchema = z.object({
    month: monthSchema,
    language: languageSchema,
    categoryCheck: categoryCheckSchema,
});

// Type dérivé du schéma : fixe le générique de trackStepWithFallback
// pour que le chemin nominal (skipped: false) et le fallback (skipped: true) soient compatibles.
type CategorizeOutput = z.infer<typeof categorizeOutputSchema>;

const analyzeOutputSchema = z.object({
    month: monthSchema,
    language: languageSchema,
    categoryCheck: categoryCheckSchema,
    stats: analysisStatsSchema,
});

// Les identifiants des étapes sont utilisés par le frontend
// (util/analysis-pipeline.ts) : ne pas les renommer.

// ─────────────────────────────────────────────────────────────
// Étape 1 : récupération des transactions
// Démarre aussi le suivi de progression, clé par runId.
// ─────────────────────────────────────────────────────────────

const fetchStep = createStep({
    id: 'fetch-transactions',

    inputSchema: z.object({
        month: monthSchema,
        language: languageSchema,
    }),

    outputSchema: fetchOutputSchema,

    execute: async ({ inputData, runId }) => {
        startProgress(runId, inputData.month);

        return trackStep(runId, 'fetch-transactions', async () => {
            const expenses = getExpenses({ month: inputData.month });

            if (expenses.length === 0) {
                throw new Error(`Aucune dépense enregistrée pour ${inputData.month}.`);
            }

            return {
                month: inputData.month,
                language: inputData.language,
                expenses,
            };
        });
    },
});

// ─────────────────────────────────────────────────────────────
// Étape 2 : vérification des catégories
// Category Agent + validation en TypeScript + fallback
// ─────────────────────────────────────────────────────────────

const categorizeStep = createStep({
    id: 'categorize',

    inputSchema: fetchOutputSchema,

    outputSchema: categorizeOutputSchema,

    execute: async ({ inputData, runId }) =>
        trackStepWithFallback<CategorizeOutput>(
            runId,
            'categorize',

            async () => {
                const labelById = new Map(inputData.expenses.map((e) => [e.id, e.label]));

                const items = await checkExpenseCategories(
                    inputData.expenses.map((e) => ({
                        id: e.id,
                        label: e.label,
                        currentCategory: e.category,
                    })),
                );

                return {
                    month: inputData.month,
                    language: inputData.language,
                    categoryCheck: {
                        checkedCount: items.length,
                        skipped: false,
                        inconsistent: items
                            .filter((item) => !item.isConsistent)
                            .map((item) => ({
                                id: item.id,
                                label: labelById.get(item.id)!,
                                currentCategory: item.currentCategory,
                                suggestedCategory: item.suggestedCategory,
                            })),
                    },
                };
            },

            (error) => {
                console.warn('[workflow] Category check skipped:', error);

                return {
                    month: inputData.month,
                    language: inputData.language,
                    categoryCheck: {
                        checkedCount: 0,
                        skipped: true,
                        inconsistent: [],
                    },
                };
            },
        ),
});

// ─────────────────────────────────────────────────────────────
// Étape 3 : calculs déterministes en TypeScript
// Aucun appel LLM : l'interprétation se fait dans l'étape « report ».
// ─────────────────────────────────────────────────────────────

const analyzeStep = createStep({
    id: 'analyze',

    inputSchema: categorizeOutputSchema,

    outputSchema: analyzeOutputSchema,

    execute: async ({ inputData, runId }) =>
        trackStep(runId, 'analyze', () => ({
            month: inputData.month,
            language: inputData.language,
            categoryCheck: inputData.categoryCheck,
            stats: computeAnalysis(inputData.month),
        })),
});

// ─────────────────────────────────────────────────────────────
// Étape 4 : interprétation + rapport (un seul appel LLM structuré)
// - 429 (quota) : arrêt immédiat, inutile de réessayer.
// - autre erreur (503, sortie invalide...) : jusqu'à MAX_ATTEMPTS essais, avec attente croissante.
// ─────────────────────────────────────────────────────────────

const reportStep = createStep({
    id: 'report',

    inputSchema: analyzeOutputSchema,

    outputSchema: saveStepInputSchema,

    execute: async ({ inputData, runId }) =>
        trackStep(runId, 'report', async () => {
            const { month, language, stats, categoryCheck } = inputData;

            const prompt = [
                'Interpret the statistics and write the monthly expense report.',
                `Language: ${language}.`,
                `Month: ${month}.`,
                '<statistics>',
                asPromptData(stats),
                '</statistics>',
                '<category_check_status>',
                categoryCheck.skipped ? 'skipped' : 'performed',
                '</category_check_status>',
                '<questionable_categories>',
                asPromptData(categoryCheck.inconsistent),
                '</questionable_categories>',
                'Return a JSON object with "findings" (3 to 5 strings) and "sections" (2 to 4 objects with "title" and "body").',
            ].join('\n');

            let interpretation: Interpretation | null = null;
            let lastError: unknown;

            for (let attempt = 1; attempt <= MAX_ATTEMPTS && !interpretation; attempt++) {
                try {
                    const res = await reportAgent.generate(prompt, {
                        structuredOutput: { schema: interpretationSchema },
                        abortSignal: AbortSignal.timeout(60_000),
                    });

                    const parsed = interpretationSchema.safeParse(res.object);

                    if (!parsed.success) {
                        console.warn(`[report] tentative ${attempt} : schéma invalide`, {
                            issues: parsed.error.issues,
                            object: res.object,
                            text: res.text?.slice(0, 500),
                        });
                    } else {
                        interpretation = normalizeInterpretation(parsed.data);

                        if (!interpretation) {
                            console.warn(
                                `[report] tentative ${attempt} : constats ou sections vides`,
                                parsed.data,
                            );
                        }
                    }
                } catch (error) {
                    lastError = error;

                    // Quota / limite de débit : réessayer tout de suite ne sert à rien.
                    if (isRateLimitError(error)) {
                        console.error('[report] quota ou limite de débit atteint, arrêt sans nouvelle tentative.');
                        throw new Error(
                            'Quota du fournisseur de modèle atteint (429). Réessaie plus tard ou active la facturation.',
                        );
                    }

                    console.warn(`[report] tentative ${attempt} : erreur d'appel`, error);
                }

                if (!interpretation && attempt < MAX_ATTEMPTS) {
                    await sleep(RETRY_BASE_DELAY_MS * attempt);
                }
            }

            if (!interpretation) {
                throw new Error(
                    `Report Agent: aucun résultat exploitable après ${MAX_ATTEMPTS} tentatives.`,
                    { cause: lastError },
                );
            }

            return {
                month,
                language,
                stats,
                categoryCheck,
                // Contrats conservés pour le frontend :
                // une ligne "- ..." par constat.
                findings: interpretation.findings
                    .map((finding) => `- ${finding.replace(/^-\s*/, '')}`)
                    .join('\n'),
                // Markdown découpé par "## " côté front (splitReport) et rendu dans ReportDetails.
                report: interpretation.sections
                    .map((section) => `## ${section.title}\n\n${section.body}`)
                    .join('\n\n'),
            };
        }),
});

// ─────────────────────────────────────────────────────────────
// Étape 5 : sauvegarde du rapport
// Code pur → produit le reportId utilisé par /reports/:id
// ─────────────────────────────────────────────────────────────

const saveStep = createStep({
    id: 'save-report',

    inputSchema: saveStepInputSchema,

    outputSchema: finalResultSchema,

    execute: async ({ inputData, runId }) =>
        trackStep(runId, 'save-report', async () => {
            // La langue a servi à générer le rapport.
            // Elle n'est pas ajoutée à StoredReport.
            const { language: _language, ...reportData } = inputData;

            return {
                ...reportData,
                reportId: saveReport(reportData).reportId,
            };
        }),
});

export const expenseAnalysisWorkflow = createWorkflow({
    id: 'expense-analysis',

    description:
        'Full monthly expense analysis: fetches transactions, checks categories, computes trends and writes a report. Input: a month in YYYY-MM and a language.',

    inputSchema: z.object({
        month: monthSchema,
        // Valeur par défaut si l'appelant ne fournit pas la langue.
        language: languageSchema.default('French'),
    }),

    outputSchema: finalResultSchema,
})
    // Enchaînement séquentiel, dans l'ordre de la timeline du frontend.
    .then(fetchStep)
    .then(categorizeStep)
    .then(analyzeStep)
    .then(reportStep)
    .then(saveStep)
    .commit();