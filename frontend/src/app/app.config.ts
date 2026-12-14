import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { provideCopilotKit } from '@copilotkit/angular';

import { routes } from './app.routes';
import { ExpenseCopilotToolsService } from './tools/expense-copilot-tools.service';

import { basicCatalog } from '@copilotkit/angular/a2ui';
import { BasicCatalog, provideA2Ui, provideMarkdownRenderer } from '@a2ui/angular/v0_9';

import { marked } from 'marked';
import { ExpenseUiActionsService } from './services/expense-ui-actions.service';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';

registerLocaleData(localeFr, 'fr-FR');

const BASE_URL = 'http://localhost:4555';

export const API_URL = `${BASE_URL}/api`;
export const COPILOTKIT_URL = `${BASE_URL}/api/copilotkit`;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    provideRouter(routes, withComponentInputBinding()),

    provideCharts(withDefaultRegisterables()),

    provideCopilotKit({
      runtimeUrl: COPILOTKIT_URL,
      defaultToolRendering: true,
      a2ui: {
        catalog: basicCatalog,
        includeSchema: true,
      },
    }),

    provideA2Ui(() => ({
      catalogs: [inject(BasicCatalog)],
    })),

    provideMarkdownRenderer(async (markdown) =>
      marked.parse(String(markdown ?? '')),
    ),

    provideAppInitializer(() => {
      inject(ExpenseCopilotToolsService);
      inject(ExpenseUiActionsService);
    }),
  ],
};