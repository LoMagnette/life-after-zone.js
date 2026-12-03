// `npm run step -- 4`: remet la démo (projects/chenil) à l'étape 4, c'est-à-dire le code du tag chenil-4.
// Sans numéro: l'étape 0, le point de départ du live. Le deck ne bouge pas; `npm start` recharge tout seul.
//
// Le « décor » de la démo reste celui d'aujourd'hui, à toutes les étapes: aucune étape n'y touche, et il a pu
// s'améliorer après coup (les portraits des chiens par exemple). Seul le code qu'on écrit en live est restauré.
import { execFileSync } from 'node:child_process';

const KEEP = ['projects/chenil/src/app/dog.ts', 'projects/chenil/src/styles.scss', 'projects/chenil/STEPS.md'];

const step = process.argv[2] ?? '0';
if (!/^\d+$/.test(step)) {
  console.error('Usage: npm run step -- <numéro>   (0 = point de départ)');
  process.exit(1);
}
const exclude = KEEP.map((path) => `:(exclude)${path}`);
execFileSync('git', ['checkout', `chenil-${step}`, '--', 'projects/chenil', ...exclude], { stdio: 'inherit' });
console.log(`🐾 Démo à l'étape ${step} (chenil-${step}).`);
