import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FPS, Mover, PaperClock } from './clock';
import type { DogState } from './story';

const WALK = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/walk-${n}.png`);
const SIT = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/sit-${n}.png`);
/** Dodo: debout, se baisse, couché (deux images: il respire), ouvre un œil, se relève. */
const SLEEP = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/sleep-${n}.png`);
/** Tout content (de profil): assis, se redresse, debout, s'incline pour jouer, saute, debout langue pendante. */
const EXCITED = [1, 2, 3, 4, 5, 6].map((n) => `/bouvier/excited-${n}.png`);
/** Proportions des images (largeur / hauteur) et hauteur du chien qui marche par rapport au chien assis. */
const SIT_RATIO = 447 / 496;
const WALK_RATIO = 490 / 377;
const WALK_SCALE = 0.78;
/** Images du dodo: même cadrage pour les six (le sol au même endroit); debout, il a la taille du chien qui marche. */
const SLEEP_RATIO = 463 / 360;
const SLEEP_SCALE = WALK_SCALE * (386 / 378);
/** Se coucher (images 1, 2), puis couché; se réveiller (5, 6). Durées en secondes. */
const LIE_DOWN = [0.25, 0.6];
const GET_UP = [0.35, 0.7];
/** Images « excited »: même cadrage pour les six; assis (image 1), il a la taille du chien assis. */
const EXCITED_RATIO = 431 / 400;
const EXCITED_SCALE = 464 / 418;
/** Se redresser (images 1, 2, 3), puis des salves: s'incliner, sauter, retomber; entre deux, debout, la langue dehors. */
const PERK_UP = [0.15, 0.45, 0.65];
const BOUNCE = [0.25, 0.55, 0.9];
const BURST = 2 * BOUNCE[2];
const EVERY = 4.5;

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
    '[class.excited]': 'excitedFor() !== undefined',
  },
  template: `
    @for (src of walk; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 'w' + i" />
    }
    @for (src of sit; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 's' + i" />
    }
    @for (src of sleep; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 'z' + i" />
    }
    @for (src of excited; track src; let i = $index) {
      <img [src]="src" alt="" [class.on]="frame() === 'e' + i" />
    }
    @if (asleep()) {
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
  /** Dernière pose vue, et le moment où il a quitté le dodo (pour jouer le réveil). */
  private lastPose: DogState['pose'] | undefined;
  private wokeAt = -Infinity;
  private sleepAt = 0;

  protected readonly walk = WALK;
  protected readonly sit = SIT;
  protected readonly sleep = SLEEP;
  protected readonly excited = EXCITED;

  constructor() {
    effect(() => {
      const { x, y } = this.state();
      untracked(() => this.mover.target(x, y, this.clock.now()));
    });
    effect(() => {
      this.stamp();
      const pose = this.state().pose;
      untracked(() => {
        const now = this.clock.now();
        this.barkAt = now;
        if (this.lastPose === 'sleep' && pose !== 'sleep') this.wokeAt = now;
        if (this.lastPose !== 'sleep' && pose === 'sleep') this.sleepAt = now;
        this.lastPose = pose;
      });
    });
  }

  private readonly t = computed(() => this.clock.frame() / FPS);
  protected readonly walking = computed(() => this.mover.moving(this.t()) && this.mover.horizontal());

  protected readonly pos = computed(() => {
    const now = this.t();
    const p = this.mover.at(now);
    // Sur l'escalier: un petit saut d'une marche à l'autre.
    const hop = this.mover.hop(now, 5);
    return { x: p.x, y: p.y - hop };
  });

  /** Secondes depuis qu'il s'est couché (arrivé à sa place), ou undefined s'il ne dort pas. */
  private readonly sleptFor = computed(() => {
    if (this.state().pose !== 'sleep' || this.walking()) return undefined;
    // Il se couche une fois arrivé, et une seule fois (pas à chaque étape de la slide).
    return this.t() - Math.max(this.sleepAt, this.mover.end());
  });

  /** En train de se relever (images 5, 6), juste après le dodo. */
  private readonly gettingUp = computed(() => {
    const since = this.t() - this.wokeAt;
    return this.state().pose !== 'sleep' && !this.walking() && since >= 0 && since < GET_UP[1];
  });

  /** Secondes depuis le début de la joie (à chaque étape: chaque cadeau le relance), ou undefined. */
  protected readonly excitedFor = computed(() => {
    if (this.state().pose !== 'excited' || this.walking() || this.gettingUp()) return undefined;
    return Math.max(0, this.t() - this.barkStart());
  });

  /** Une des images du dodo est à l'écran (cadrage et proportions différents). */
  private readonly sleepSheet = computed(() => this.sleptFor() !== undefined || this.gettingUp());

  protected readonly height = computed(
    () =>
      this.state().h *
      (this.walking() ? WALK_SCALE : this.sleepSheet() ? SLEEP_SCALE : this.excitedFor() !== undefined ? EXCITED_SCALE : 1),
  );
  protected readonly ratio = computed(() =>
    this.walking()
      ? WALK_RATIO
      : this.sleepSheet()
        ? SLEEP_RATIO
        : this.excitedFor() !== undefined
          ? EXCITED_RATIO
          : SIT_RATIO,
  );
  // Le Mover n'est pas un signal: on relit sa direction à chaque image (demi-tour sans s'arrêter).
  protected readonly flip = computed(() => {
    this.t();
    if (this.walking()) return this.mover.direction() < 0;
    return this.excitedFor() !== undefined && !!this.state().faceLeft;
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

  /** Couché, les yeux fermés (après s'être baissé): les « z » montent. */
  protected readonly asleep = computed(() => (this.sleptFor() ?? -1) >= LIE_DOWN[1]);

  protected readonly zzz = computed(() => {
    const t = this.t();
    return [0, 1, 2].map((i) => {
      const k = (t * 0.4 + i / 3) % 1;
      // Ils partent de la tête (à droite, couchée) et montent en s'éloignant.
      return { x: 82 + k * 18, y: 30 - k * 45, size: 1.2 + i * 0.5 };
    });
  });

  /** L'image à montrer: 'w0'..'w5' (marche) ou 's0'..'s5' (assis). */
  protected readonly frame = computed(() => {
    const f = this.clock.frame();
    if (this.walking()) return `w${f % 6}`;
    const slept = this.sleptFor();
    if (slept !== undefined) {
      if (slept < LIE_DOWN[0]) return 'z0';
      if (slept < LIE_DOWN[1]) return 'z1';
      // Couché: il respire, une image par seconde.
      return Math.floor((slept - LIE_DOWN[1]) / 1) % 2 ? 'z3' : 'z2';
    }
    if (this.gettingUp()) return this.t() - this.wokeAt < GET_UP[0] ? 'z4' : 'z5';
    const joy = this.excitedFor();
    if (joy !== undefined) {
      const perk = PERK_UP.findIndex((end) => joy < end);
      if (perk >= 0) return `e${perk}`;
      const u = (joy - PERK_UP[2]) % EVERY;
      if (u >= BURST) return 'e5';
      return `e${3 + BOUNCE.findIndex((end) => u % BOUNCE[2] < end)}`;
    }
    switch (this.state().pose) {
      case 'wag':
        return `s${[3, 4, 5, 4][Math.floor(f / 2) % 4]}`;
      case 'pant':
        return `s${[1, 2][Math.floor(f / 3) % 2]}`;
      case 'bark':
        return this.barking() ? `s${[1, 0][Math.floor(f / 2) % 2]}` : `s${[1, 2][Math.floor(f / 3) % 2]}`;
      default:
        // Assis: de temps en temps, un coup de queue.
        return f % 72 < 60 ? 's0' : `s${[3, 4, 5, 4][Math.floor(f / 2) % 4]}`;
    }
  });
}
