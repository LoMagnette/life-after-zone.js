// `npm run step -- 4`: remet la démo (projects/chenil) à l'étape 4, c'est-à-dire les fichiers du tag chenil-4.
// Sans numéro: l'étape 0, le point de départ du live. Le deck ne bouge pas; `npm start` recharge tout seul.
import { execFileSync } from 'node:child_process';

const step = process.argv[2] ?? '0';
if (!/^\d+$/.test(step)) {
  console.error('Usage: npm run step -- <numéro>   (0 = point de départ, 10 = arrivée)');
  process.exit(1);
}
execFileSync('git', ['checkout', `chenil-${step}`, '--', 'projects/chenil'], { stdio: 'inherit' });
console.log(`🐾 Démo à l'étape ${step} (chenil-${step}).`);
