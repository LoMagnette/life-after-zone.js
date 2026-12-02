import { NgZone, inject } from '@angular/core';

/**
 * Compte les rendus d'un composant: son template appelle `touch(el)` à chaque passage, un rendu = un appel.
 * Le nombre est écrit directement dans `el` et `touch()` renvoie toujours '' : le template ne voit jamais de
 * valeur qui change, donc pas d'ExpressionChangedAfterItHasBeenChecked (NG0100) en mode dev.
 * La micro-tâche évite de compter le second passage de vérification du mode dev. Elle part hors de la zone:
 * avec zone.js, une micro-tâche dans la zone relancerait un rendu, sans fin. Sans zone.js, NgZone ne fait rien.
 * À créer dans un champ de composant (contexte d'injection).
 */
export class RenderCounter {
  private readonly zone = inject(NgZone);
  private n = 0;
  private armed = false;

  touch(el: HTMLElement): string {
    if (!this.armed) {
      this.armed = true;
      el.textContent = String(++this.n);
      this.zone.runOutsideAngular(() => queueMicrotask(() => (this.armed = false)));
    }
    return '';
  }
}
