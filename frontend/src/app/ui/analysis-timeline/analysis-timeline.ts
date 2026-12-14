import { Component, computed, input } from '@angular/core';
import { StepState } from '../../utils/analysis-pipeline';
import { TimelineStep } from './analysis-timeline.model';
// ⚠️ Conserve tes imports existants pour StepState et TimelineStep.

const STATE_LABELS: Record<StepState, string> = {
  pending: 'à venir',
  running: 'en cours',
  done: 'terminé',
  failed: 'échec',
  skipped: 'ignorée',
};

@Component({
  selector: 'app-analysis-timeline',
  styleUrl: './analysis-timeline.scss',
  templateUrl: './analysis-timeline.html',
})
export class AnalysisTimeline {
  readonly steps = input.required<readonly TimelineStep[]>();
  /** Durée écoulée en secondes ; null masque le chrono. */
  readonly elapsed = input<number | null>(null);

  // Une étape ignorée (fallback) est considérée comme traitée.
  protected readonly doneCount = computed(
    () => this.steps().filter((s) => s.state === 'done' || s.state === 'skipped').length,
  );

  protected readonly percent = computed(() => {
    const total = this.steps().length;
    return total > 0 ? (this.doneCount() / total) * 100 : 0;
  });

  protected statusLabel(state: StepState): string {
    return STATE_LABELS[state];
  }
}