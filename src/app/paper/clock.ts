import { Injectable, signal } from '@angular/core';

/** Cadence du papier découpé: 12 images par seconde, comme un film d'animation « en deux ». */
export const FPS = 12;

/**
 * L'horloge du plateau: un compteur d'images. Tout ce qui bouge lit `frame()`, et rien ne bouge
 * entre deux images. Démarrée par le premier plateau affiché, arrêtée quand il n'y en a plus.
 */
@Injectable({ providedIn: 'root' })
export class PaperClock {
  readonly frame = signal(0);
  private users = 0;
  private raf = 0;
  private start = 0;

  /** Secondes écoulées, arrondies à l'image. */
  now(): number {
    return this.frame() / FPS;
  }

  acquire(): () => void {
    if (this.users++ === 0) {
      this.start = performance.now() - this.frame() * (1000 / FPS);
      const tick = (t: number) => {
        this.raf = requestAnimationFrame(tick);
        const f = Math.floor(((t - this.start) / 1000) * FPS);
        if (f !== this.frame()) this.frame.set(f);
      };
      this.raf = requestAnimationFrame(tick);
    }
    return () => {
      if (--this.users === 0) cancelAnimationFrame(this.raf);
    };
  }
}

/** Interpolation douce (départ et arrivée en douceur). */
export const ease = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Suit une cible (x, y): quand elle change, on part de la position affichée et on y va à vitesse
 * constante. Retourne la position à l'image courante et si on est en route (et dans quel sens).
 */
export class Mover {
  private from = { x: NaN, y: NaN };
  private to = { x: NaN, y: NaN };
  private startAt = 0;
  private dur = 0;

  constructor(
    private readonly speed: number,
    private readonly minDur = 0.4,
  ) {}

  target(x: number, y: number, now: number): void {
    if (x === this.to.x && y === this.to.y) return;
    if (Number.isNaN(this.to.x)) {
      // Première position: on y est déjà (sauf entrée en scène, gérée par l'état de départ).
      this.from = this.to = { x, y };
      this.dur = 0;
      return;
    }
    this.from = this.at(now);
    this.to = { x, y };
    this.startAt = now;
    const d = Math.hypot(x - this.from.x, (y - this.from.y) * 0.6);
    this.dur = d < 0.01 ? 0 : Math.max(this.minDur, d / this.speed);
  }

  /** Avancement 0..1 du trajet en cours. */
  progress(now: number): number {
    return this.dur === 0 ? 1 : Math.min((now - this.startAt) / this.dur, 1);
  }

  at(now: number): { x: number; y: number } {
    const k = this.progress(now);
    return { x: this.from.x + (this.to.x - this.from.x) * k, y: this.from.y + (this.to.y - this.from.y) * k };
  }

  /** Heure d'arrivée du trajet en cours (ou du dernier). */
  end(): number {
    return this.startAt + this.dur;
  }

  moving(now: number): boolean {
    return this.progress(now) < 1;
  }

  direction(): number {
    return Math.sign(this.to.x - this.from.x) || 1;
  }

  /** Changement de hauteur (marche d'escalier): saut. */
  climbing(): boolean {
    return Math.abs(this.to.y - this.from.y) > 0.5;
  }
}
