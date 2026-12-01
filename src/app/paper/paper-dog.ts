import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FPS, Mover, PaperClock } from './clock';
import type { DogState } from './story';

const WALK = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/walk-${n}.png`);
const SIT = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/sit-${n}.png`);
/** Proportions des images (largeur / hauteur) et hauteur du chien qui marche par rapport au chien assis. */
const SIT_RATIO = 447 / 496;
const WALK_RATIO = 490 / 377;
const WALK_SCALE = 0.78;

/**
 * Le bouvier, en dessins image par image (public/bouvier): six images de marche (de profil, vers la droite)
 * et six assis (neutre, gueule ouverte, langue, et trois pour remuer la queue).
 * Toutes les images sont dans la page en même temps: on en montre une, sans chargement ni clignotement.
 */
@Component({
  selector: 'app-paper-dog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.left.%]': 'pos().x',
    '[style.top.%]': 'pos().y',
    '[style.height.%]': 'height()',
    '[style.aspect-ratio]': 'ratio()',
    '[class.flip]': 'flip()',
  },
  template: `
    @for (src of walk; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 'w' + i" />
    }
    @for (src of sit; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 's' + i" />
    }
    @if (asleep()) {
      <!-- Paupières fermées, posées sur les yeux du dessin assis. -->
      <i class="lid" style="left: 44.3%"></i>
      <i class="lid" style="left: 58.8%"></i>
      @for (z of zzz(); track $index) {
        <b class="z" [style.left.%]="z.x" [style.top.%]="z.y" [style.font-size.cqw]="z.size">z</b>
      }
    }
    @if (barking()) {
      <span class="bubble">Wouf !</span>
    }
    @if (state().tag && !walking()) {
      <span class="tag">{{ state().tag }}</span>
    }
  `,
  styleUrl: './paper-dog.scss',
})
export class PaperDog {
  readonly state = input.required<DogState>();
  /** Change à chaque étape: un nouvel aboiement repart de zéro. */
  readonly stamp = input(0);

  private readonly clock = inject(PaperClock);
  private readonly mover = new Mover(32);
  private barkAt = 0;

  protected readonly walk = WALK;
  protected readonly sit = SIT;

  constructor() {
    effect(() => {
      const { x, y } = this.state();
      untracked(() => this.mover.target(x, y, this.clock.now()));
    });
    effect(() => {
      this.stamp();
      this.state().pose;
      untracked(() => (this.barkAt = this.clock.now()));
    });
  }

  private readonly t = computed(() => this.clock.frame() / FPS);
  protected readonly walking = computed(() => this.mover.moving(this.t()) && this.mover.horizontal());

  protected readonly pos = computed(() => {
    const now = this.t();
    const p = this.mover.at(now);
    // Sur l'escalier: un petit saut d'une marche à l'autre.
    const hop = this.mover.climbing() && this.walking() ? Math.sin(Math.PI * this.mover.progress(now)) * 5 : 0;
    return { x: p.x, y: p.y - hop };
  });

  protected readonly height = computed(() => this.state().h * (this.walking() ? WALK_SCALE : 1));
  protected readonly ratio = computed(() => (this.walking() ? WALK_RATIO : SIT_RATIO));
  // Le Mover n'est pas un signal: on relit sa direction à chaque image (demi-tour sans s'arrêter).
  protected readonly flip = computed(() => {
    this.t();
    return this.walking() && this.mover.direction() < 0;
  });

  /** Début de l'aboiement: à l'arrivée s'il marchait, sinon au changement d'étape. */
  private barkStart(): number {
    return Math.max(this.barkAt, this.mover.end());
  }

  protected readonly barking = computed(() => {
    if (this.state().pose !== 'bark' || this.walking()) return false;
    const since = this.t() - this.barkStart();
    return since >= 0 && since < 1.6;
  });

  protected readonly asleep = computed(() => this.state().pose === 'sleep' && !this.walking());

  protected readonly zzz = computed(() => {
    const t = this.t();
    return [0, 1, 2].map((i) => {
      const k = (t * 0.4 + i / 3) % 1;
      return { x: 70 + k * 30, y: 10 - k * 30, size: 1.2 + i * 0.5 };
    });
  });

  /** L'image à montrer: 'w0'..'w5' (marche) ou 's0'..'s5' (assis). */
  protected readonly frame = computed(() => {
    const f = this.clock.frame();
    if (this.walking()) return `w${f % 6}`;
    switch (this.state().pose) {
      case 'wag':
        return `s${[3, 4, 5, 4][Math.floor(f / 2) % 4]}`;
      case 'pant':
        return `s${[1, 2][Math.floor(f / 3) % 2]}`;
      case 'bark':
        return this.barking() ? `s${[1, 0][Math.floor(f / 2) % 2]}` : `s${[1, 2][Math.floor(f / 3) % 2]}`;
      case 'sleep':
        return 's0';
      default:
        // Assis: de temps en temps, un coup de queue.
        return f % 72 < 60 ? 's0' : `s${[3, 4, 5, 4][Math.floor(f / 2) % 4]}`;
    }
  });
}
