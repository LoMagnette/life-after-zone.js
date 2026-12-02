// Le monde d'avant: zone.js patche setTimeout, les événements, fetch… pour savoir quand redessiner.
// Ce fichier est déclaré dans `polyfills` (angular.json): le build sait alors que l'app tourne sous zone.js,
// et transpile async/await pour que zone.js puisse les suivre.
// Étape 9: on supprime cet import, et provideZoneChangeDetection() dans app.config.ts.
import 'zone.js';
