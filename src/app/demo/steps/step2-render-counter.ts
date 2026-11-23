import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Dog, RenderCounter } from '../dog';

const DOGS: Dog[] = [
  { id: 1, name: 'Frites', coat: 'noir', weight: 38, age: 4, trait: "Garde la porte d'entrée et le canapé." },
  { id: 2, name: 'Speculoos', coat: 'bringé', weight: 34, age: 2, trait: 'Mange ce qui tombe, et ce qui ne tombe pas.' },
  { id: 3, name: 'Bruegel', coat: 'gris', weight: 41, age: 6, trait: 'Observe tout le monde depuis le fond du jardin.' },
];

/**
 * LIVE 2 / 4: les cartes. On garde l'étape 1 (le compteur est maintenant un signal) et on ajoute des cartes.
 *
 * Objectif: les cartes sont en « Eager » (l'ancien défaut), elles se redessinent à chaque aboiement.
 *   1. Cliquer sur « Aboyer »: le compteur de rendus de chaque carte monte, alors que les chiens n'ont pas changé.
 *   2. Supprimer la ligne `changeDetection` dans DogCard. (OnPush est le défaut en 22.)
 * Cheat sheet: ../solutions/step2.md
 */
@Component({
  selector: 'app-dog-card',
  changeDetection: ChangeDetectionStrategy.Eager,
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
  selector: 'app-step2-render-counter',
  imports: [DogCard],
  template: `
    <h1 class="demo-title">Le chenil : les cartes</h1>
    <p class="lead">Aboyer ne change aucun chien. Aucune carte ne devrait se redessiner.</p>

    <div class="row" style="margin-bottom:1.2rem">
      <button class="primary" (click)="bark()">Aboyer</button>
      <span class="big">{{ barks() }}</span>
    </div>

    <div class="grid-2">
      @for (d of dogs; track d.id) {
        <article class="card"><app-dog-card [dog]="d" /></article>
      }
    </div>
  `,
})
export class Step2RenderCounter {
  protected readonly dogs = DOGS;
  protected readonly barks = signal(0);

  protected bark(): void {
    setTimeout(() => this.barks.update((n) => n + 1), 500);
  }
}
