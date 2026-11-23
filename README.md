# Angular sans Zone : quand le futur devient la valeur par défaut

Slides et démo live du talk sur Angular zoneless (suite de
[Angular: Faster, Lighter, Stronger](https://github.com/LoMagnette/2025-Angular-Faster-Lighter-Stronger)).
Le plan complet est dans [PLAN.md](PLAN.md).

```bash
npm install
npm start          # http://localhost:4200
npm test
npm run build
```

## Utilisation

| Touche | Action |
|---|---|
| `→` `Espace` / `←` | slide suivante / précédente |
| `N` | notes orateur |
| `O` | plan de la présentation |
| `D` / `S` | slides ↔ démo : D ouvre la démo qui correspond à la slide courante (champ `demo` dans `slides.json`), S revient à la slide |
| `F` | plein écran |

## Structure

- `src/app/slides/slides.json`: tout le contenu des slides et les notes orateur. C'est le fichier à éditer (`slides.data.ts` ne fait que le charger).
- `src/app/three/`: les scènes three.js (chargé à la demande, hors du bundle initial).
- `src/app/demo/steps/`: le chenil, en 4 étapes cumulatives. Chaque fichier = solution de la précédente + une brique cassée, prête pour le live coding.
- `src/app/demo/solutions/`: les cheat sheets avec le code d'arrivée.
- `public/data/dogs.json`: les bouviers de la démo.
- `src/app/demo/latency.ts`: 600 ms de latence artificielle pour la démo 3 (les données).
