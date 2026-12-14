import { Component, signal } from '@angular/core';
import { CopilotChat } from '@copilotkit/angular';
import { RouterOutlet } from '@angular/router';
import { AnalysisProgressPanel } from './ui/analysis-progress-panel/analysis-progress-panel';

@Component({
  imports: [CopilotChat, RouterOutlet, AnalysisProgressPanel],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('frontend');
}
