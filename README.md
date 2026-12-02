# Angular sans Zone : quand le futur devient la valeur par défaut

Slides et démo live du talk sur Angular zoneless (suite de
[Angular: Faster, Lighter, Stronger](https://github.com/LoMagnette/2025-Angular-Faster-Lighter-Stronger)).
Le plan complet est dans [PLAN.md](PLAN.md).

Le deck est lui-même une app Angular 22, zoneless : les slides, les animations et la démo tournent sans zone.js.

```bash
npm install
npm start          # les slides (http://localhost:4200) et la démo live (http://localhost:4201), ensemble
npm test
npm run build
```

## Utilisation

| Touche | Action |
|---|---|
| `→` `Espace` / `←` | slide suivante / précédente |
| `N` | notes orateur |
| `O` | plan de la présentation |
| `D` / `S` | slides ↔ démo : D ouvre la démo live (le chenil en plein écran), S revient à la slide |
| `F` | plein écran |

Une URL pointe directement sur une slide : `/slides/8` ouvre la huitième.

## Structure

- `src/app/slides/slides.json`: tout le contenu des slides et les notes orateur. C'est le fichier à éditer (`slides.data.ts` ne fait que le charger).
- `src/app/paper/`: le plateau en papier découpé (voir plus bas).
- `src/app/three/`: les scènes three.js (chargé à la demande, hors du bundle initial).
- `projects/chenil/`: la démo live, une seule page (port 4201, lancée par `npm start` avec les slides). Une étape par commit, tags `chenil-0` … `chenil-10`, en suivant les slides ; `npm run step -- 4` remet la démo à l'étape 4. Le pas-à-pas est dans [`projects/chenil/STEPS.md`](projects/chenil/STEPS.md).
- `src/app/demo-page.ts`: la page `/demo` du deck, qui affiche le chenil en plein écran.
- `scripts/start.mjs`: `npm start`, les deux `ng serve` côte à côte (`npm run slides` ou `npm run demo` pour un seul).
- `scripts/step.mjs`: `npm run step -- N`, les fichiers de la démo à l'étape N (sans numéro : l'étape 0, avant le talk).
- `public/data/dogs.json`: les bouviers de la démo.

## Le plateau en papier

Derrière les slides, un seul plateau en papier découpé raconte le talk : la mascotte Angular, un bouvier, et des
accessoires (le sapin des composants dans son pot zone.js, la machine à schematics, la balance des Signal Forms, le
portail…). Il se transforme d'une slide à l'autre au lieu de repartir de zéro : ce qui est posé au chapitre 4 est
encore là au chapitre 8.

- `story.ts` : l'histoire. Pour chaque slide (par son `id` dans `slides.json`), une liste de changements, un par
  appui sur `→`. On n'écrit que ce qui change ; `then` enchaîne la suite quelques secondes plus tard. Les positions
  sont en % du plateau 16:9 (`x` = centre, `y` = ligne du sol sous l'objet).
- `paper-stage.ts` / `.scss` : le plateau et le dessin de tous les accessoires (`kind` : `box`, `pot`, `machine`,
  `portal`…).
- `paper-mascot.ts` : la mascotte en SVG (poses, humeurs, objets tenus : cocktail, livre, baguette magique).
- `paper-dog.ts` : le bouvier, en dessins image par image dans `public/bouvier/` (marche, assis, dodo, tout content).
- `paper-tree.ts` : le sapin et ses ampoules (ce qui se re-rend, avec et sans zone.js).
- `clock.ts` : l'horloge à 12 images par seconde (le rythme « stop motion ») et les déplacements.

Pour ajouter des images du chien : six images de même cadrage (le sol au même endroit), 360 à 400 px de haut, fond
transparent, dans `public/bouvier/`, puis une pose dans `paper-dog.ts`.

Avec `prefers-reduced-motion`, les animations s'arrêtent et chaque étape s'affiche directement dans son état final.

## Stack

Angular 22 (zoneless, signaux, `OnPush` partout), three.js pour les scènes 3D, Vitest pour les tests.

## Licence

[MIT](LICENSE) © 2026 Loic Magnette
