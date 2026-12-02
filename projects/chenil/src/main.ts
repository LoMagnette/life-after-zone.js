// Pour le live: ces deux entrées ne sont importées qu'aux étapes 2 (toSignal) et 7 (Signal Forms). Les charger dès
// le départ évite que le serveur de dev les découvre en pleine démo: il réoptimiserait ses dépendances et
// rechargerait la page, avec une erreur NG0203 au passage.
import '@angular/core/rxjs-interop';
import '@angular/forms/signals';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
