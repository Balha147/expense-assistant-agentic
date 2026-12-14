import { EventEmitter } from 'node:events';

export type StepStatus = 'running' | 'done' | 'failed' | 'skipped';
export type RunStatus = 'running' | 'done' | 'failed';

export interface AnalysisProgress {
    runId: string;
    month: string;
    startedAt: string;
    status: RunStatus;
    steps: Record<string, StepStatus>;
}

export type ProgressEvent = AnalysisProgress & { serverNow: string };

const FINAL_STEP = 'save-report';
const MAX_ENTRIES = 50;

export const progressEvents = new EventEmitter();
progressEvents.setMaxListeners(100);

const runs = new Map<string, AnalysisProgress>();
let latestRunId: string | null = null;

const toEvent = (p: AnalysisProgress): ProgressEvent => ({
    ...p,
    steps: { ...p.steps },
    serverNow: new Date().toISOString(),
});

export function startProgress(runId: string, month: string): void {
    const progress: AnalysisProgress = {
        runId,
        month,
        startedAt: new Date().toISOString(),
        status: 'running',
        steps: {},
    };

    runs.set(runId, progress);
    latestRunId = runId;

    if (runs.size > MAX_ENTRIES) {
        const oldest = runs.keys().next().value;
        if (oldest) runs.delete(oldest);
    }

    progressEvents.emit('update', toEvent(progress));
}

function update(runId: string, stepId: string, status: StepStatus): void {
    const progress = runs.get(runId);
    if (!progress) return;

    progress.steps[stepId] = status;

    if (status === 'failed') {
        progress.status = 'failed';
    }

    if (status === 'done' && stepId === FINAL_STEP) {
        progress.status = 'done';
    }

    progressEvents.emit('update', toEvent(progress));
}

export async function trackStep<T>(
    runId: string,
    stepId: string,
    run: () => Promise<T> | T,
): Promise<T> {
    update(runId, stepId, 'running');

    try {
        const result = await run();
        update(runId, stepId, 'done');
        return result;
    } catch (error) {
        update(runId, stepId, 'failed');
        throw error;
    }
}

/**
 * Exécute une étape facultative.
 * En cas d'erreur, retourne le fallback et marque l'étape skipped.
 */
export async function trackStepWithFallback<T>(
    runId: string,
    stepId: string,
    run: () => Promise<T> | T,
    fallback: (error: unknown) => Promise<T> | T,
): Promise<T> {
    update(runId, stepId, 'running');

    try {
        const result = await run();
        update(runId, stepId, 'done');
        return result;
    } catch (error) {
        try {
            const result = await fallback(error);
            update(runId, stepId, 'skipped');
            return result;
        } catch (fallbackError) {
            update(runId, stepId, 'failed');
            throw fallbackError;
        }
    }
}

export function getLatestProgress(): ProgressEvent | undefined {
    const progress = latestRunId ? runs.get(latestRunId) : undefined;
    return progress ? toEvent(progress) : undefined;
}