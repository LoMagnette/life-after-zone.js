# Le Chenil : de zone.js à zoneless, en suivant les slides

Une seule app, un seul écran : on donne des os 🦴 aux bouviers, le chien du jour tourne, on cherche, le chouchou
porte une couronne 👑, et un popup (`<dialog>`) inscrit un nouveau chien. Chaque carte affiche son nombre de rendus.

```bash
npm start              # les slides (http://localhost:4200) ET la démo (http://localhost:4201)
npm run step           # avant le talk : la démo au point de départ (étape 0)
npm run step -- 4      # ça plante en live ? la démo à l'étape 4, le serveur recharge tout seul
```

Dans les slides, `D` affiche la démo en plein écran ; `S` (ou « ← slides ») revient à la slide.
Chaque étape est **un commit** tagué `chenil-0` … `chenil-10`, en suivant les slides (OnPush avant de retirer
zone.js), et ne touche que
`projects/chenil` : slides et démo marchent ensemble à toutes les étapes. Après le talk : `git checkout HEAD -- projects/chenil`.

## Les étapes

| Slide | Tag | Étape | Fichier(s) | Lignes (+/−) |
|---|---|---|---|---|
| | `chenil-0` | Le point de départ : zone.js, `Eager`, `@Input`/`@Output`, champs, `subscribe`, Reactive Forms | | |
| 5 · Les signaux | `chenil-1` | `signal()` | `app.ts` | +11 / −11 |
| | `chenil-2` | `toSignal()` : la requête HTTP | `app.ts` | +3 / −3 |
| | `chenil-3` | `computed()` | `app.ts` | +7 / −9 |
| | `chenil-4` | `linkedSignal()` | `app.ts` | +5 / −5 |
| | `chenil-5` | `effect()` | `app.ts` | +5 / −2 |
| | `chenil-6` | `input()`, `output()` (la carte), `model()` (la recherche) | `dog-card.ts`, `search-box.ts` | +13 / −19 |
| 6 · Signal Forms | `chenil-7` | Signal Forms | `register-form.ts` | +19 / −16 |
| 9 · OnPush par défaut | `chenil-8` | Retirer `Eager` (et le toast devient un signal) | les 4 composants | +9 / −13 |
| | `chenil-9` | Retirer zone.js | `polyfills.ts`, `app.config.ts` | +1 / −5 |
| 12 · HTTP | `chenil-10` | `httpResource()` | `app.ts` | +8 / −7 |

### 1 · `signal()` (`app.ts`)

```ts
protected readonly newcomers = signal<Dog[]>([]);
protected readonly query = signal('');
protected readonly bones = signal(loadBones());
```
Lectures avec `()` : `this.newcomers()`, `this.query()`, `this.bones()`, et `bones()[dog.id]` dans le template.
Écritures avec `update()` :
`this.bones.update((bones) => ({ ...bones, [dog.id]: (bones[dog.id] ?? 0) + 1 }))`,
`this.newcomers.update((dogs) => [nouveau, ...dogs])`.
`[(query)]="query"` ne change pas : le two-way binding accepte un signal.

### 2 · `toSignal()` (`app.ts`)

La requête HTTP est un Observable. Au lieu de s'abonner et de recopier le résultat dans un champ :
```ts
import { toSignal } from '@angular/core/rxjs-interop';

protected readonly dogs = toSignal(this.http.get<Dog[]>('/data/dogs.json'), { initialValue: [] });
```
On supprime le `subscribe` de `ngOnInit()` (`toSignal` se désabonne tout seul) ; `this.dogs` → `this.dogs()`.

### 3 · `computed()` (`app.ts`)

`visible()`, `totalBones()` et `leaderId()` deviennent des `computed`, le template ne change pas :
```ts
protected readonly visible = computed(() =>
  [...this.newcomers(), ...this.dogs()].filter((dog) => dog.name.toLowerCase().includes(this.query().toLowerCase())),
);
protected readonly totalBones = computed(() => Object.values(this.bones()).reduce((sum, n) => sum + n, 0));
protected readonly leaderId = computed(() => { … });
```

### 4 · `linkedSignal()` (`app.ts`)

Le chien du jour repart de zéro quand la liste visible change :
```ts
protected readonly spotlight = linkedSignal({ source: () => this.visible(), computation: () => 0 });
```
`this.spotlight++` → `this.spotlight.update((n) => n + 1)`, `this.spotlight` → `this.spotlight()`, et on
supprime `(queryChange)="spotlight = 0"` du template.

### 5 · `effect()` (`app.ts`)

```ts
constructor() {
  effect(() => saveBones(this.bones()));
}
```
et on supprime `saveBones(this.bones())` de `giveBone()`.

### 6 · `input()`, `output()`, `model()` (`dog-card.ts`, `search-box.ts`)

```ts
// dog-card.ts : dog → dog() et bones → bones() dans le template
readonly dog = input.required<Dog>();
readonly bones = input(0);
readonly bone = output();
```

`model()` : la recherche a un bouton « × » qui la vide. C'est l'enfant qui écrit une valeur que possède le parent.
Avant : `@Input() query`, `@Output() queryChange` et une méthode `search()` qui met à jour l'un et émet l'autre.
Après :
```ts
// search-box.ts
readonly query = model('');
// template : [value]="query()" (input)="query.set(box.value)"
//            @if (query()) { <button (click)="query.set('')">×</button> }
```
Le parent ne change pas : `[(query)]="query"`, et son signal `query` suit (cliquer « × » réaffiche tous les chiens).

### 7 · Signal Forms (`register-form.ts`)

```ts
import { FormField, form, min, minLength, required } from '@angular/forms/signals';

imports: [FormField],
readonly registered = output<NewDog>();
protected readonly dog = signal<NewDog>({ name: '', weight: 35 });
protected readonly dogForm = form(this.dog, (dog) => {
  required(dog.name);
  minLength(dog.name, 3);
  min(dog.weight, 20);
});
```
Template : `<form (submit)="submit($event)">`, `[formField]="dogForm.name"`,
`dogForm.name().touched() && dogForm.name().invalid()`, `[disabled]="dogForm().invalid()"`. Dans `submit()` :
`event.preventDefault()`, `this.registered.emit(this.dog())`, `this.dogForm().reset({ name: '', weight: 35 })`.

### 8 · Retirer `Eager` (les 4 composants)

On supprime `changeDetection: ChangeDetectionStrategy.Eager` partout : OnPush est le défaut depuis Angular 22.
Deux os sur une carte : seule cette carte se redessine (les autres compteurs ne bougent plus). **Mais** le toast
« Bienvenue » ne disparaît plus : c'est le dernier champ simple, vidé dans un `setTimeout`, et rien ne prévient un
composant OnPush qu'il doit se redessiner. Il devient un signal :
```ts
protected readonly toast = signal('');
this.toast.set(`Bienvenue ${dog.name} !`);
setTimeout(() => this.toast.set(''), 2500);
// template : @if (toast()) { … {{ toast() }} … }
```

### 9 · Retirer zone.js (`polyfills.ts`, `app.config.ts`)

On supprime `import 'zone.js';` et `provideZoneChangeDetection(…)`. Rien ne casse : tout est déjà signal + OnPush.
`window.Zone` n'existe plus ; le bundle initial passe de 269,9 kB à 231,8 kB (76,6 kB → 64,5 kB transférés).

### 10 · `httpResource()` (`app.ts`)

```ts
import { httpResource } from '@angular/common/http';

protected readonly dogs = httpResource<Dog[]>(() => '/data/dogs.json', { defaultValue: [] });
```
À la place du `toSignal(this.http.get(…))` de l'étape 2 : plus de `HttpClient` à injecter ;
`this.dogs()` → `this.dogs.value()`. En bonus, l'état de chargement est un signal :
```html
@if (dogs.isLoading()) { <p class="loading">🐕 Le chenil se réveille…</p> }
```

## Bon à savoir

- `npm run step` restaure le code de l'étape, mais garde `dog.ts`, `styles.scss` et ce fichier tels
  qu'aujourd'hui : aucune étape n'y touche, et c'est là que vivent les portraits des chiens
  (`public/bouvier/portraits/portrait-<id>.webp`, découpés dans une seule planche).
- zone.js reste installé (on rejoue la démo depuis l'étape 0). Il est importé dans `polyfills.ts`, déclaré dans
  `polyfills` (angular.json) : le build sait alors que l'app tourne sous zone.js et transpile `async`/`await`
  pour qu'il les suive.
- `main.ts` importe d'avance `@angular/core/rxjs-interop` et `@angular/forms/signals` : sinon le serveur de dev les
  découvre aux étapes 2 et 7, recharge la page en pleine démo et affiche une erreur NG0203.
