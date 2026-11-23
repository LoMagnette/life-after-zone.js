# Démo 3: les données (on part de la solution de l'étape 2)

**Avant**: la liste en dur est remplacée par un `subscribe` qui écrit dans des champs de classe. Sans zone, « Chargement… » reste affiché. Taper dans le filtre, ou aboyer, force un rendu et la liste apparaît: c'est le bug « ça marche parfois » de la migration.

```ts
import { httpResource } from '@angular/common/http';
import { Component, computed, signal } from '@angular/core';

protected readonly query = signal('');
protected readonly coat = signal('all');

protected readonly dogs = httpResource<Dog[]>(() => '/data/dogs.json?coat=' + this.coat(), {
  defaultValue: [],
});

protected readonly filtered = computed(() => {
  const q = this.query().toLowerCase();
  const c = this.coat();
  return this.dogs.value().filter((d) => (c === 'all' || d.coat === c) && d.name.toLowerCase().includes(q));
});
```

Template:
```html
<input type="search" (input)="query.set($any($event.target).value)" />
<select (change)="coat.set($any($event.target).value)">…</select>
<button (click)="dogs.reload()">reload()</button>
status: {{ dogs.status() }}

@if (dogs.isLoading()) { <p class="muted">Chargement…</p> }
@for (d of filtered(); track d.id) { … }
```
Supprimer `OnInit`, `HttpClient`, `inject`, et les champs `dogs`, `loading`, `query`, `coat`.

**Après**: filtrer ne redessine pas les cartes qui restent (compteurs inchangés, `track d.id` + OnPush).

**À dire**: changer `coat` relance la requête et annule la précédente. 600 ms de latence artificielle (`demo/latency.ts`) pour voir `loading`.
**Caveat**: `resource` est fait pour lire, pas pour écrire.
