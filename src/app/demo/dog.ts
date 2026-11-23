export interface Dog {
  id: number;
  name: string;
  coat: 'noir' | 'bringé' | 'gris' | 'fauve';
  weight: number;
  age: number;
  trait: string;
}

/**
 * Compteur de rendus. On l'appelle depuis le template: un rendu = un appel.
 * La micro-tâche évite que le second passage de checkNoChanges (mode dev)
 * ne compte deux fois et ne déclenche NG0100.
 */
export class RenderCounter {
  private n = 0;
  private armed = false;
  touch(): number {
    if (!this.armed) {
      this.armed = true;
      this.n++;
      queueMicrotask(() => (this.armed = false));
    }
    return this.n;
  }
}
