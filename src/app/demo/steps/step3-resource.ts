import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Dog, RenderCounter } from '../dog';

/**
 * LIVE 3 / 4: les données. On garde les étapes 1 et 2 (aboiements en signal, cartes OnPush)
 * et on remplace la liste en dur par un vrai chargement.
 *
 * Objectif: la liste ne s'affiche jamais (« Chargement… » à vie), car le subscribe écrit dans des
 * champs de classe. Taper une lettre dans le filtre (ou aboyer) force un rendu et la liste apparaît:
 * c'est exactement le bug « ça marche des fois » qu'on rencontre en migrant.
 *   1. Remplacer HttpClient + subscribe par httpResource<Dog[]>.
 *   2. Remplacer filtered() par un computed() qui lit dogs.value().
 *   3. Brancher isLoading(), status() et reload() dans le template.
 *   4. Observer les compteurs: filtrer ne redessine pas les cartes qui restent.
 * Cheat sheet: ../solutions/step3.md
 */
@Component({
  selector: 'app-dog-card',
  template: `
    <h3>🐕 {{ dog().name }}</h3>
    <p class="muted">{{ dog().trait }}</p>
    <small>{{ dog().coat }} · {{ dog().weight }} kg · {{ dog().age }} ans</small>
    <p class="renders">rendus : <b>{{ counter.touch() }}</b></p>
  `,
  styles: `.renders { margin: 0.6rem 0 0; color: var(--muted); b { color: var(--accent); font-size: 1.3rem; } }`,
})
export class DogCard {
  readonly dog = input.required<Dog>();
  protected readonly counter = new RenderCounter();
}

@Component({
  selector: 'app-step3-resource',
  imports: [DogCard],
  template: `
    <h1 class="demo-title">Le chenil : les données</h1>
    <p class="lead">Des bouviers à charger et à filtrer. Sans subscribe, si possible.</p>

    <div class="row" style="margin-bottom:1rem">
      <button class="primary" (click)="bark()">Aboyer</button>
      <span class="big">{{ barks() }}</span>
      <input type="search" placeholder="Nom…" (input)="setQuery($any($event.target).value)" />
      <select (change)="setCoat($any($event.target).value)">
        @for (c of coats; track c) {
          <option [value]="c">{{ c }}</option>
        }
      </select>
    </div>

    @if (loading) {
      <p class="muted">Chargement…</p>
    }

    <div class="grid-2">
      @for (d of filtered(); track d.id) {
        <article class="card"><app-dog-card [dog]="d" /></article>
      }
    </div>
  `,
})
export class Step3Resource implements OnInit {
  private readonly http = inject(HttpClient);

  protected readonly barks = signal(0);
  protected readonly coats = ['all', 'noir', 'bringé', 'gris', 'fauve'];
  protected dogs: Dog[] = [];
  protected loading = true;
  protected query = '';
  protected coat = 'all';

  ngOnInit(): void {
    this.http.get<Dog[]>('/data/dogs.json').subscribe((dogs) => {
      this.dogs = dogs;
      this.loading = false;
    });
  }

  protected bark(): void {
    setTimeout(() => this.barks.update((n) => n + 1), 500);
  }

  protected setQuery(q: string): void {
    this.query = q;
  }

  protected setCoat(c: string): void {
    this.coat = c;
  }

  protected filtered(): Dog[] {
    const q = this.query.toLowerCase();
    return this.dogs.filter((d) => (this.coat === 'all' || d.coat === this.coat) && d.name.toLowerCase().includes(q));
  }
}
