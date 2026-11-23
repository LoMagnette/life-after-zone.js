# Plan de la présentation

**Titre** : *Angular sans Zone : quand le futur devient la valeur par défaut*

**Suite de** : [Angular: Faster, Lighter, Stronger](https://github.com/LoMagnette/2025-Angular-Faster-Lighter-Stronger) (démo « Sheep in Space », une étape = un commit).
**Durée supposée** : 50 min (≈ 30 min de slides + démo entrelacés, 10 min de questions). À ajuster.
**Langue** : français, « vous » et « on ».
**Thème visuel** : bouvier des Flandres, palette du drapeau belge (noir, jaune, rouge). Les noms de chiens de la démo sont inventés (Frites, Speculoos, Bruegel…), à remplacer par les vôtres si vous voulez.

## Point d'attention avant de monter sur scène

L'abstract dit « avec Angular 22, zoneless devient la valeur par défaut ». D'après les sources que j'ai trouvées, ce n'est pas tout à fait ça :

| Version | Ce qui change |
|---|---|
| 21 | Zoneless par défaut pour les nouveaux projets (zone.js n'est plus dans `angular new`). La démo précédente le dit d'ailleurs : « by default since angular 21 ». |
| 22 | `OnPush` devient le comportement par défaut (l'ancien défaut est renommé `Eager`), Signal Forms stables, `resource`/`httpResource` stables. |

Le fil rouge du talk reste valable, mais la slide « Ce qui change » dira « 21 puis 22 » et non « 22 tout seul ». Le projet généré dans ce repo (Angular 22.3) confirme : pas de zone.js, pas de `changeDetection` dans le composant racine.

À vérifier aussi : l'**API de Mutations** n'existe pas encore officiellement dans Angular. Il y a des solutions de l'écosystème (NgRx Toolkit, TanStack Query). On la présentera comme « ce qui se prépare », avec la question du moment (lecture vs écriture), sans promettre d'API.

## Fil rouge

Une idée par partie, et une seule : **on ne demande plus à Angular de deviner quand quelque chose a changé, on le lui dit.**

Analogie récurrente (le chien remplace les moutons du talk précédent) : **zone.js, c'est faire le tour de toute la maison à chaque bruit. Un signal, c'est mon bouvier des Flandres qui aboie devant la bonne porte.** Un bouvier est un chien de garde: il prévient, il ne patrouille pas.

## Déroulé

### 0. Ouverture (3 min)
- Rappel du talk précédent : « on avait des signaux, des formulaires, et une dernière étape : zoneless. Ce soir, on va au bout. »
- Question à la salle : qui a encore `zone.js` dans son `polyfills` ? Qui sait pourquoi ?
- Promesse : trois choses à retenir.

### 1. Zone.js, le pilote automatique (5 min)
- Ce que ça faisait : monkey-patch de `setTimeout`, `Promise`, événements DOM → `ApplicationRef.tick()`.
- Le prix : re-rendus inutiles, stack traces illisibles, taille du bundle, librairies qui cassent le patching (`async/await` natif).
- **Visuel three.js** : un arbre de composants en 3D. Mode *zone* : chaque événement fait clignoter tout l'arbre. Mode *signal* : seul le chemin concerné s'allume.
- Honnêteté : « zone.js nous a bien servi, soyons honnêtes. »

### 2. Ce qui a changé (4 min)
- Chronologie 17 → 22 : signals, control flow, zoneless expérimental → stable, défaut 21, OnPush défaut 22.
- Ce qui déclenche la détection de changements en zoneless : `signal.set`, `markForCheck`, événements du template, `AsyncPipe`, `ComponentRef.setInput`.

### 3. Penser en signaux, pas en cycles (8 min) — **démo 1 et 2**
- Modèle mental : graphe de dépendances (`signal` → `computed` → template), `effect` en dernier recours.
- **Visuel three.js** : le graphe de signaux en 3D, on clique un nœud, la « saleté » se propage.
- **Démo 1** : le piège classique. Un `setTimeout` qui modifie un champ simple. Zone : ça marche. Zoneless : l'écran ne bouge pas. Fix : `signal`.
- **Démo 2** : compteur de rendus par composant, avec `OnPush` par défaut. Voir ce qui se redessine vraiment.
- Pièges : mutation d'objets dans un signal, `effect` qui écrit un signal, `linkedSignal` plutôt qu'un `effect` de synchronisation.

### 4. Les données : resource et httpResource (6 min) — **démo 3**
- `resource`, `rxResource`, `httpResource` : lecture réactive, `status`, `error`, `reload`.
- **Démo 3** : on recharge la liste de bouviers quand un filtre (signal) change, sans `subscribe`, sans `async`.
- Caveat : `resource` est pour la **lecture**. Pour l'écriture, voir partie 7.

### 5. Les formulaires : Signal Forms (5 min) — **démo 4**
- Modèle = un signal, schéma de validation, `FormField`.
- **Démo 4** : le formulaire d'inscription d'un bouvier (nom, robe, poids), validation, état dirty/touched.
- Pas de schematic de migration depuis les Reactive Forms : on le dit clairement.

### 6. Migrer : la conclusion (3 min)
Pas une démo, un récap. Si on a compris les démos, la migration n'a rien de mystérieux :
- un écran qui ne bouge plus, c'est la démo 1 (signal) ;
- un composant qui se redessine trop, c'est la démo 2 (OnPush) ;
- un `subscribe` qui écrit dans un champ, c'est la démo 3 (resource).
Trois réflexes : une version à la fois ; OnPush puis signaux ; mode hybride puis retrait de zone.js. Tests : `whenStable()`.

### 7. Et après ? (4 min)
- **Selectorless components** : importer le composant par sa classe dans le template, fin des `selector`/`imports` à synchroniser.
- **Mutations** : l'écriture comme la lecture, avec état (`pending`, `error`). Ce qui existe déjà (NgRx Toolkit, TanStack) et ce que l'équipe Angular explore.
- Pas un engagement de roadmap : « probablement pas en production demain ».

### 8. Conclusion (2 min)
- **Trois choses à retenir** :
  1. Zoneless, c'est dire à Angular quand ça change, pas lui laisser deviner.
  2. Signaux d'abord, `effect` en dernier recours.
  3. Migrer, c'est un effort, mais en petites étapes ça passe.
- « Allez tester, amusez-vous. » Lien du repo, une étape par commit.

## Démos en live coding : un seul chenil qui grandit

Une seule app, le chenil. Chaque démo repart de la solution de la précédente et ajoute une brique qui ne marche pas sans zone.js. Pas de slide de démo: on bascule avec D (la démo suit la position dans les slides). Les solutions sont dans `src/app/demo/solutions/` (cheat sheets testées, enchaînées).

| Démo | On ajoute | Live |
|---|---|---|
| 1. Ça aboie | compteur d'aboiements (champ + `setTimeout`) : l'écran ne bouge pas | passer en `signal` |
| 2. Les cartes | trois cartes `Eager` avec compteur de rendus | supprimer une ligne (OnPush par défaut) |
| 3. Les données | liste chargée par `HttpClient` + `subscribe` : « Chargement… » à vie | `httpResource` + `computed` |
| 4. L'inscription | formulaire câblé à la main | `form()` + validateurs + `[formField]` |

## Matériel dans l'app

| Besoin | Où |
|---|---|
| Contenu des slides + notes orateur | `src/app/slides/slides.json` |
| Slides, navigation clavier, notes orateur (`N`), vue d'ensemble (`O`) | `/slides/:n` |
| Visuels three.js (arbre zone vs signal, graphe de signaux) | `src/app/three/` |
| Démos live, une route par étape | `/demo/:step` |
| Basculer slides ↔ démo sans quitter la salle | touche `D` |

## Ce qui reste à décider

- Durée réelle du slot (30, 45 ou 60 min).
- Un commit par étape de démo, comme dans le talk précédent ?
- Langue des slides : français pour l'instant, dictionnaire facile à extraire si besoin d'une version anglaise.
