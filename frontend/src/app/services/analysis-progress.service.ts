import { computed, DestroyRef, inject, Service, signal } from '@angular/core';

import { buildPipeline } from '../utils/analysis-pipeline';
import { monthLabel } from '../a2ui/expense-summary-card/expense-surface.messages';
import { API_URL } from '../app.config';

export type AnalysisStatus = 'idle' | 'running' | 'done' | 'failed';

interface ProgressEvent {
    runId: string;
    month: string;
    startedAt: string;
    serverNow: string;
    status: 'running' | 'done' | 'failed';
    steps: Record<string, string>;
}

/** Au-delà, une analyse "en cours" est considérée comme abandonnée. */
const MAX_WAIT_SECONDS = 180;
/** Durée pendant laquelle le panneau reste affiché après une analyse réussie. */
const DONE_VISIBLE_MS = 5000;
/** Une analyse déjà terminée mais récente (ex. échec immédiat) est quand même affichée. */
const RECENT_RUN_SECONDS = 10;

/**
 * État global de l'analyse, reçu en temps réel du serveur par SSE (EventSource) :
 * il ne dépend ni du chat ni de la façon dont CopilotKit rend les cartes.
 * EventSource se reconnecte automatiquement ; le serveur renvoie l'état courant à chaque connexion.
 */
@Service()
export class AnalysisProgressService {
    readonly status = signal<AnalysisStatus>('idle');
    readonly month = signal<string | null>(null);
    readonly elapsed = signal(0);
    readonly error = signal<string | null>(null);

    private readonly steps = signal<Record<string, string>>({});
    private currentRun: string | null = null; // runId de l'analyse suivie
    private source: EventSource | null = null;
    private ticker: ReturnType<typeof setInterval> | null = null;
    private hideTimer: ReturnType<typeof setTimeout> | null = null;
    private skewMs = 0; // décalage horloge serveur - horloge navigateur
    private startedAtMs = 0;

    readonly pipeline = computed(() => buildPipeline(this.steps()));

    readonly title = computed(() => {
        const month = this.month();
        return month ? `Analyse de ${monthLabel(month)}` : 'Analyse des dépenses';
    });

    /** Toutes les étapes actuellement en cours (plusieurs en parallèle possible). */
    readonly runningSteps = computed(() => this.pipeline().filter((s) => s.state === 'running'));

    /** Étape en cours, ou la première à venir si rien n'a encore démarré. */
    readonly currentStep = computed(
        () => this.runningSteps()[0] ?? this.pipeline().find((s) => s.state === 'pending'),
    );

    /** Numéro (1-based) de la première étape en cours ; 0 tant que rien n'a démarré. */
    readonly currentIndex = computed(() => {
        const index = this.pipeline().findIndex((s) => s.state === 'running');
        return index === -1 ? 0 : index + 1;
    });

    /** Au moins une étape est déjà terminée ou ignorée. */
    readonly hasProgress = computed(() =>
        this.pipeline().some((s) => s.state === 'done' || s.state === 'skipped'),
    );

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.source?.close();
            this.stopTicker();
            this.clearHideTimer();
        });
        this.connect();
    }

    dismiss(): void {
        this.clearHideTimer();
        this.stopTicker();
        this.status.set('idle');
    }

    private connect(): void {
        this.source = new EventSource(`${API_URL}/reports/progress/stream`);

        this.source.addEventListener('progress', (event) => {
            try {
                this.apply(JSON.parse((event as MessageEvent<string>).data) as ProgressEvent);
            } catch {
                /* évènement illisible : ignoré */
            }
        });
    }

    private apply(data: ProgressEvent): void {
        // Nouvelle analyse détectée.
        if (data.runId !== this.currentRun) {
            this.currentRun = data.runId;

            const ageSeconds = (Date.parse(data.serverNow) - Date.parse(data.startedAt)) / 1000;

            // Déjà terminée depuis un moment avant qu'on la voie (ex. page rechargée) : on ne l'affiche pas.
            if (data.status !== 'running' && ageSeconds > RECENT_RUN_SECONDS) return;

            this.clearHideTimer();
            this.error.set(null);
            this.status.set('running');
            this.skewMs = Date.parse(data.serverNow) - Date.now();
            this.startedAtMs = Date.parse(data.startedAt);
            this.startTicker();
        }

        // On ne met à jour que l'analyse qu'on affiche (pas après un "Fermer").
        if (this.status() !== 'running') return;

        this.month.set(data.month);
        this.steps.set(data.steps);

        if (data.status === 'done') {
            this.stopTicker();
            this.status.set('done');
            this.clearHideTimer();
            this.hideTimer = setTimeout(() => {
                if (this.status() === 'done') this.status.set('idle');
            }, DONE_VISIBLE_MS);
        } else if (data.status === 'failed') {
            this.stopTicker();
            this.error.set("L'analyse n'a pas pu être générée.");
            this.status.set('failed');
        }
    }

    /** Chrono local, recalé sur l'horloge du serveur. */
    private startTicker(): void {
        this.stopTicker();

        const tick = () => {
            const seconds = Math.max(
                0,
                Math.floor((Date.now() + this.skewMs - this.startedAtMs) / 1000),
            );
            this.elapsed.set(seconds);

            if (seconds >= MAX_WAIT_SECONDS && this.status() === 'running') {
                this.stopTicker();
                this.error.set("L'analyse a dépassé le délai maximum.");
                this.status.set('failed');
            }
        };

        tick();
        this.ticker = setInterval(tick, 1000);
    }

    private stopTicker(): void {
        if (this.ticker) clearInterval(this.ticker);
        this.ticker = null;
    }

    private clearHideTimer(): void {
        if (this.hideTimer) clearTimeout(this.hideTimer);
        this.hideTimer = null;
    }
}