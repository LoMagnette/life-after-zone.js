import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { demoLatency } from './demo/latency';

// Pas de zone.js, pas de provideZonelessChangeDetection() : c'est le comportement
// par défaut. Si on voulait l'ancien monde, il faudrait le demander explicitement.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch(), withInterceptors([demoLatency])),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Transitions uniquement quand on les demande (classe pan-right, crossfade ou iris sur <html>):
      // toutes les autres navigations restent instantanées.
      withViewTransitions({
        onViewTransitionCreated: ({ transition }) => {
          const root = document.documentElement;
          if (!['pan-right', 'crossfade', 'iris'].some((c) => root.classList.contains(c))) {
            // Une transition sautée rejette ses promesses (AbortError): on les absorbe.
            transition.ready.catch(() => undefined);
            transition.finished.catch(() => undefined);
            transition.updateCallbackDone.catch(() => undefined);
            transition.skipTransition();
            return;
          }
          void transition.finished.finally(() => root.classList.remove('pan-right', 'crossfade', 'iris'));
        },
      }),
    ),
  ],
};
