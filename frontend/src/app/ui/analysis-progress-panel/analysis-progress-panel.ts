import { Component, computed, inject } from '@angular/core';

import { ANALYSIS_PIPELINE } from '../../utils/analysis-pipeline';
import { AnalysisTimeline } from '../analysis-timeline/analysis-timeline';
import { AnalysisProgressService } from '../../services/analysis-progress.service';

@Component({
  selector: 'app-analysis-progress-panel',
  imports: [AnalysisTimeline],
  styleUrl: './analysis-progress-panel.scss',
  templateUrl: './analysis-progress-panel.html',
})
export class AnalysisProgressPanel {
  protected readonly progress = inject(AnalysisProgressService);

  protected readonly subtitle = computed(() => {
    switch (this.progress.status()) {
      case 'done':
        return 'Analyse terminée. Le rapport est disponible dans le chat.';
      case 'failed':
        return this.progress.error() ?? "L'analyse a échoué.";
      default: {
        const running = this.progress.runningSteps();
        const total = ANALYSIS_PIPELINE.length;

        // Plusieurs étapes en parallèle : on les liste sans numéro d'étape.
        if (running.length > 1) {
          return `En cours : ${running.map((s) => s.label).join(', ')}.`;
        }

        // Une seule étape en cours.
        if (running.length === 1) {
          const step = running[0];
          return `Étape ${this.progress.currentIndex()}/${total} : ${step.label}. ${step.description}.`;
        }

        // Rien en cours : soit on démarre, soit on passe d'une étape à la suivante.
        return this.progress.hasProgress()
          ? "Passage à l'étape suivante…"
          : "Démarrage de l'analyse…";
      }
    }
  });
}