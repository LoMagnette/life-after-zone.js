import { JsonPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, input, signal } from '@angular/core';
import { Dog, RenderCounter } from '../dog';

interface NewDog {
  name: string;
  coat: Dog['coat'];
  weight: number;
}

const EMPTY: NewDog = { name: '', coat: 'noir', weight: 35 };

/**
 * LIVE 4 / 4: l'inscription. On garde tout le reste (aboiements, cartes, httpResource)
 * et on ajoute un formulaire pour inscrire un bouvier au chenil.
 *
 * Objectif: le modèle est déjà un signal, mais les champs sont câblés à la main, sans validation.
 *   1. form(this.model, schema) avec required, minLength, min.
 *   2. Remplacer [value] + (input) par [formField] (importer FormField).
 *   3. Afficher errors() quand touched(), et désactiver le bouton avec invalid().
 *   4. Inscrire « Abc »: la carte apparaît dans la liste, aucun autre composant ne se redessine.
 * Cheat sheet: ../solutions/step4.md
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
  selector: 'app-step4-signal-form',
  imports: [JsonPipe, DogCard],
  template: `
    <h1 class="demo-title">Le chenil : l'inscription</h1>
    <p class="lead">Le modèle est un signal. Le formulaire devrait en être une vue.</p>

    <div class="grid-2">
      <div>
        <form class="card" (submit)="submit($event)">
          <div class="field">
            <label>Nom
              <input [value]="model().name" (input)="patch('name', $any($event.target).value)" />
            </label>
          </div>
          <div class="field">
            <label>Robe
              <select [value]="model().coat" (change)="patch('coat', $any($event.target).value)">
                <option>noir</option>
                <option>bringé</option>
                <option>gris</option>
                <option>fauve</option>
              </select>
            </label>
          </div>
          <div class="field">
            <label>Poids (kg)
              <input type="number" [value]="model().weight" (input)="patch('weight', +$any($event.target).value)" />
            </label>
          </div>
          <div class="row">
            <button class="primary" type="submit">Inscrire au chenil</button>
            <button type="button" (click)="bark()">Aboyer ({{ barks() }})</button>
          </div>
        </form>
        <pre class="snippet">{{ model() | json }}</pre>
      </div>

      <div>
        <div class="row" style="margin-bottom:0.8rem">
          <input type="search" placeholder="Nom…" (input)="query.set($any($event.target).value)" />
          <span class="muted">{{ all().length }} bouviers · {{ dogs.status() }}</span>
        </div>
        @for (d of all(); track d.id) {
          <article class="card" style="margin-bottom:0.8rem"><app-dog-card [dog]="d" /></article>
        }
      </div>
    </div>
  `,
  styles: `
    .field { margin-bottom: 1rem; label { display: flex; flex-direction: column; gap: 0.3rem; } }
  `,
})
export class Step4SignalForm {
  protected readonly dogs = httpResource<Dog[]>(() => '/data/dogs.json', { defaultValue: [] });
  protected readonly barks = signal(0);
  protected readonly model = signal<NewDog>({ ...EMPTY });
  protected readonly registered = signal<Dog[]>([]);
  protected readonly query = signal('');
  protected readonly all = computed(() => {
    const q = this.query().toLowerCase();
    return [...this.registered(), ...this.dogs.value()].filter((d) => d.name.toLowerCase().includes(q));
  });

  protected bark(): void {
    setTimeout(() => this.barks.update((n) => n + 1), 500);
  }

  protected patch<K extends keyof NewDog>(key: K, value: NewDog[K]): void {
    this.model.update((m) => ({ ...m, [key]: value }));
  }

  protected submit(e: Event): void {
    e.preventDefault();
    const m = this.model();
    this.registered.update((list) => [
      { id: Date.now(), name: m.name, coat: m.coat, weight: m.weight, age: 1, trait: 'Nouveau au chenil.' },
      ...list,
    ]);
    this.model.set({ ...EMPTY });
  }
}
