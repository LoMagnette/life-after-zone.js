import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { slowNetwork } from './slow-network';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Le monde d'avant: zone.js (importé dans polyfills.ts) relance la détection de changements après chaque
    // clic, chaque setTimeout, chaque réponse HTTP. Depuis Angular 21, il faut le demander explicitement.
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withFetch(), withInterceptors([slowNetwork])),
  ],
};
