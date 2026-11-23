import { Component } from '@angular/core';

/**
 * LIVE 1 / 4: le chenil aboie. (Point de départ de l'app qu'on construit toute la session.)
 *
 * Objectif: l'écran ne se met plus à jour. On le répare avec un signal.
 *   1. Cliquer sur « Aboyer »: rien ne bouge. Cliquer sur « Autre événement »: la valeur apparaît.
 *   2. barks → signal(0), template → barks(), setTimeout → update().
 * Cheat sheet: ../solutions/step1.md
 */
@Component({
  selector: 'app-step1-timeout-trap',
  template: `
    <h1 class="demo-title">Le chenil : ça aboie</h1>
    <p class="lead">Un bouvier aboie dans une demi-seconde. Le compteur devrait suivre.</p>

    <section class="card bad">
      <h3>Aboiements</h3>
      <p class="big">{{ barks }}</p>
      <div class="row">
        <button class="primary" (click)="bark()">Aboyer (dans 500 ms)</button>
        <button (click)="noop()">Autre événement</button>
      </div>
    </section>
  `,
})
export class Step1TimeoutTrap {
  protected barks = 0;

  protected bark(): void {
    setTimeout(() => this.barks++, 500);
  }

  protected noop(): void {}
}
