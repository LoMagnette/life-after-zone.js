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

### 3. Penser en signaux, pas en cycles (8 min) — **démo : chenil-1 à 6**
- Modèle mental : graphe de dépendances (`signal` → `computed` → template), `effect` en dernier recours.
- **Visuel three.js** : le graphe de signaux en 3D, on clique un nœud, la « saleté » se propage.
- **Démo** : dans le chenil, les os, la recherche et les nouveaux venus deviennent des `signal` ; la requête HTTP (un Observable) devient un signal avec `toSignal()` ; les calculs du template des `computed` ; le chien du jour un `linkedSignal` ; la sauvegarde des os un `effect` ; la carte passe à `input()` / `output()`, et la recherche à `model()` (son bouton × écrit la valeur du parent).
- Pièges : mutation d'objets dans un signal, `effect` qui écrit un signal, `linkedSignal` plutôt qu'un `effect` de synchronisation.

### 4. Les données : resource et httpResource (6 min) — **démo : chenil-10**
- `resource`, `rxResource`, `httpResource` : lecture réactive, `status`, `error`, `reload`.
- **Démo** : le `toSignal(http.get(…))` de l'étape 2 devient `httpResource` : même signal, plus `isLoading()` (le chargement s'affiche tout seul), `error()`, `reload()` et une valeur modifiable.
- Caveat : `resource` est pour la **lecture**. Pour l'écriture, voir partie 7.

### 5. Les formulaires : Signal Forms (5 min) — **démo : chenil-7**
- Modèle = un signal, schéma de validation, `FormField`.
- **Démo** : le popup d'inscription d'un bouvier (nom, poids) quitte les Reactive Forms : `form()`, validateurs, `[formField]`.
- Pas de schematic de migration depuis les Reactive Forms : on le dit clairement.

### 6. Migrer : la conclusion (3 min)
Pas une démo, un récap. Si on a compris les démos, la migration n'a rien de mystérieux :
- un composant qui se redessine trop, c'est un `Eager` à retirer (chenil-8, compteurs de rendus) ;
- un écran qui ne bouge plus avec OnPush, c'est un champ simple qui doit devenir un `signal` (le toast de chenil-8) ;
- et quand tout est signal + OnPush, retirer zone.js ne casse rien (chenil-9) ;
- un `subscribe` qui écrit dans un champ, c'est un `toSignal()` (chenil-2), puis une `resource` (chenil-10).
Bonne nouvelle : une majeure par an au lieu de tous les 6 mois (slide « Une majeure par an », juste avant le plan), donc moins de marches à enchaîner. Trois réflexes : une version à la fois ; OnPush puis signaux ; mode hybride puis retrait de zone.js. Tests : `whenStable()`.

### 7. Et après ? (4 min)
- **Selectorless components** (slide « Selectorless », après HTTP) : importer le composant par sa classe dans le template, fin des `selector`/`imports` à synchroniser. La médaille du chien passe de `<app-dog-card>` à `<DogCard />`.
- **Mutations** : l'écriture comme la lecture, avec état (`pending`, `error`). Ce qui existe déjà (NgRx Toolkit, TanStack) et ce que l'équipe Angular explore.
- Pas un engagement de roadmap : « probablement pas en production demain ».

### 8. Conclusion (2 min)
- **Trois choses à retenir** :
  1. Zoneless, c'est dire à Angular quand ça change, pas lui laisser deviner.
  2. Signaux d'abord, `effect` en dernier recours.
  3. Migrer, c'est un effort, mais en petites étapes ça passe.
- « Allez tester, amusez-vous. » Lien du repo, une étape par commit.

## Démo en live coding : une seule page, le chenil

Une seule app, une seule page : « Le Chenil », le fan-club des bouviers (`projects/chenil`, lancée avec les
slides par `npm start`). On part d'une app classique sous zone.js et on la fait évoluer en direct, **en suivant les
slides**, une étape de quelques lignes à la fois (OnPush avant de retirer zone.js). Chaque étape est un commit tagué `chenil-0` … `chenil-10` ;
dès `chenil-0`, slides et démo marchent ensemble (`D` / `S`, `npm start`). `npm run step` remet la démo au
départ, `npm run step -- 4` à l'étape 4 si ça plante. Le pas-à-pas est dans `projects/chenil/STEPS.md`.

| Slide | Tag | Étape |
|---|---|---|
| — | `chenil-0` | le point de départ : zone.js, `Eager`, `@Input`/`@Output`, champs simples, `subscribe`, Reactive Forms |
| 5 · Les signaux | `chenil-1` … `chenil-6` | `signal`, `toSignal`, `computed`, `linkedSignal`, `effect`, `input`/`output`/`model` |
| 6 · Signal Forms | `chenil-7` | Signal Forms |
| 9 · OnPush par défaut | `chenil-8` | retirer `Eager` ; les compteurs de rendus tombent, le toast reste affiché : il devient un signal |
| 9 · OnPush par défaut | `chenil-9` | retirer zone.js : tout est déjà signal + OnPush, rien ne casse |
| 12 · HTTP | `chenil-10` | `httpResource` à la place de `toSignal(http.get())` |

## Matériel dans l'app

| Besoin | Où |
|---|---|
| Contenu des slides + notes orateur | `src/app/slides/slides.json` |
| Slides, navigation clavier, notes orateur (`N`), vue d'ensemble (`O`) | `/slides/:n` |
| Visuels three.js (arbre zone vs signal, graphe de signaux) | `src/app/three/` |
| Démo live : le chenil en plein écran (lancé avec les slides par `npm start`) | `/demo` |
| Basculer slides ↔ démo sans quitter la salle | touche `D`, retour avec `S` |

## Ce qui reste à décider

- Durée réelle du slot (30, 45 ou 60 min).
- Langue des slides : français pour l'instant, dictionnaire facile à extraire si besoin d'une version anglaise.
