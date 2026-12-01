import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { SLIDES, beatsOf } from '../slides/slides.data';
import { FPS, PaperClock } from './clock';
import { PaperDog } from './paper-dog';
import { PaperMascot } from './paper-mascot';
import { PaperTree } from './paper-tree';
import { type Change, type PropState, START, type StageState, applyChange, resolve } from './story';

/** Rayon du trou d'un portail (bord intérieur de l'anneau), en fraction de son rayon. */
const HOLE = 0.63;

const IDS = SLIDES.map((s) => s.id);
const BEATS = (i: number) => beatsOf(SLIDES[i]);
/** Durée par défaut d'un déplacement d'accessoire (s). */
const MOVE = 0.75;

/** Confettis: positions fixes, chute image par image (animation CSS en paliers). */
const CONFETTI = Array.from({ length: 70 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return {
    x: r(1) * 100,
    delay: -r(2) * 6,
    dur: 4 + r(3) * 3,
    rot: r(4) * 360,
    color: ['#f11653', '#f637e3', '#8514f5', '#4be3a0', '#ffd54a', '#fbf6ea'][i % 6],
  };
});

/**
 * Le plateau en papier découpé, commun à toutes les slides: il reste en place quand on change de slide,
 * et passe d'un état à l'autre (story.ts). Le chien et la mascotte marchent jusqu'à leur nouvelle place,
 * les accessoires glissent image par image; les changements différés (`then`) suivent tout seuls.
 */
@Component({
  selector: 'app-paper-stage',
  imports: [NgTemplateOutlet, PaperDog, PaperMascot, PaperTree],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paper-stage.scss',
  host: { '[class.sepia]': 'state().sepia', '[class.dusk]': 'state().dusk', 'aria-hidden': 'true' },
  template: `
    <div class="wall"></div>
    @for (p of under(); track p.id) {
      <ng-container [ngTemplateOutlet]="prop" [ngTemplateOutletContext]="{ $implicit: p }" />
    }
    <div class="floor"></div>
    @for (p of back(); track p.id) {
      <ng-container [ngTemplateOutlet]="prop" [ngTemplateOutletContext]="{ $implicit: p }" />
    }
    <app-paper-mascot [state]="state().mascot" />
    <app-paper-dog [state]="state().dog" [stamp]="stamp()" />
    @for (p of front(); track p.id) {
      <ng-container [ngTemplateOutlet]="prop" [ngTemplateOutletContext]="{ $implicit: p }" />
    }

    <ng-template #prop let-p>
      <div
        [class]="'prop ' + p.kind"
        [class.wall-hung]="p.kind === 'polaroid' || p.kind === 'sign' || p.kind === 'sun' || p.kind === 'poster'"
        [class.dusk]="p.dusk"
        [class.shake]="p.shake"
        [class.pressed]="p.pressed"
        [class.busy]="p.busy"
        [class.gift]="!!p.gift"
        [style.--wrap]="p.gift"
        [style.left.%]="p.x"
        [style.top.%]="p.y"
        [style.width.%]="p.w"
        [style.height.%]="p.h"
        [style.rotate.deg]="p.rot ?? 0"
        [style.transition]="transition(p)"
        [style.clip-path]="p.hole ? holeClip(p) : null"
        [style.z-index]="p.z ?? null"
      >
        @switch (p.kind) {
          @case ('box') {
            @if (p.gift) {
              <i class="ribbon v"></i><i class="ribbon h"></i>
              <i class="bow l"></i><i class="bow r"></i><i class="knot"></i>
            } @else {
              <i class="flap l"></i><i class="flap r"></i>
            }
            @if (p.label) {
              <span class="label">{{ p.label }}</span>
            }
            @if (p.patched) {
              <i class="patch a"></i><i class="patch b"></i>
            }
            @if (p.check) {
              <b class="check">✓</b>
            }
            @if (p.tag) {
              <span class="sticker">{{ p.tag }}</span>
            }
          }
          @case ('crate') {
            <i class="slat"></i><i class="slat"></i><i class="slat"></i>
            <span class="label">{{ p.label }}</span>
          }
          @case ('polaroid') {
            <img src="/slides/last-year.png" alt="" />
            <span>{{ p.label }}</span>
          }
          @case ('flag') {
            <i class="pole"></i><i class="cloth"></i>
          }
          @case ('button') {
            <i class="cap"></i><i class="base"></i>
          }
          @case ('sign') {
            <i class="string l"></i><i class="string r"></i>
            <span>{{ p.label }}</span>
          }
          @case ('ball') {
            <i class="sphere"></i>
            <span class="label">{{ p.label }}</span>
          }
          @case ('scale') {
            <i class="post"></i>
            <span class="dial">{{ p.label }}</span>
            <i class="plate"></i>
          }
          @case ('tree') {
            <app-paper-tree [state]="p" />
          }
          @case ('portal') {
            @if (p.lip) {
              <i class="disc lip"><i class="flame"></i><i class="ring"></i></i>
            } @else {
              <i class="disc">
                <i class="flame"></i><i class="flame late"></i>
                <i class="inside"><i class="tunnel"></i><i class="tunnel"></i><i class="tunnel"></i></i>
                <i class="ring"></i>
              </i>
              @for (s of sparks; track $index) {
                <b class="spark" [style.left.%]="s.x" [style.animation-delay.s]="s.delay"></b>
              }
            }
          }
          @case ('pot') {
            <svg viewBox="0 0 100 80" preserveAspectRatio="none">
              <path d="M2 2 H98 V18 H90 L80 78 H20 L10 18 H2 Z" />
            </svg>
            <span class="label">{{ p.label }}</span>
          }
          @case ('easel') {
            <i class="leg l"></i><i class="leg r"></i>
            <div class="sheet">
              <b>Inscription</b>
              @for (line of p.lines; track $index) {
                <span [class.ok]="line.endsWith('✓')" [class.ko]="line.endsWith('✗')">{{ line }}</span>
              }
              @if (p.label) {
                <i class="submit" [class.on]="p.lit">{{ p.label }}</i>
              }
            </div>
          }
          @case ('poster') {
            <i class="pin"></i>
            <b>{{ p.label }}</b>
            @for (line of p.lines; track $index) {
              <span>{{ line }}</span>
            }
          }
          @case ('chip') {
            <span>{{ p.label }}</span>
          }
          @case ('machine') {
            <i class="funnel"></i>
            <i class="gear g1"></i><i class="gear g2"></i>
            <span class="name">ng generate</span>
            <i class="mouth"></i>
            <i class="crank"></i>
          }
          @case ('belt') {
            @for (r of rollers; track $index) {
              <i class="roller" [style.left.%]="r"></i>
            }
          }
          @case ('house') {
            <svg viewBox="0 0 100 90">
              <path d="M8 40 L50 6 L92 40 V88 H8 Z" class="wall" />
              <path d="M2 44 L50 4 L98 44" class="roof" />
              <path d="M34 88 V60 Q50 44 66 60 V88 Z" class="door" />
              <circle cx="50" cy="30" r="9" class="window" [class.lit]="p.lit" />
              <circle cx="20" cy="62" r="5" class="bell" [class.on]="p.ring" />
            </svg>
            @if (p.ring) {
              <span class="dring">Dring !</span>
            }
            @if (p.check) {
              <b class="check">✓</b>
            }
            @if (p.tag) {
              <span class="sticker">{{ p.tag }}</span>
            }
          }
          @case ('sun') {
            @for (r of rays; track $index) {
              <i class="ray" [style.rotate.deg]="r"></i>
            }
            <i class="disc"></i>
          }
          @case ('umbrella') {
            <i class="pole"></i>
            <svg viewBox="0 0 200 70">
              <path d="M4 66 Q100 -40 196 66 Q172 52 148 66 Q124 52 100 66 Q76 52 52 66 Q28 52 4 66 Z" />
              <path d="M52 66 Q76 10 100 2 M148 66 Q124 10 100 2" class="seam" />
            </svg>
          }
          @case ('confetti') {
            @for (c of confetti; track $index) {
              <i
                class="bit"
                [style.left.%]="c.x"
                [style.background]="c.color"
                [style.animation-delay.s]="c.delay"
                [style.animation-duration.s]="c.dur"
                [style.rotate.deg]="c.rot"
              ></i>
            }
          }
        }
      </div>
    </ng-template>
  `,
})
export class PaperStage {
  readonly index = input.required<number>();
  readonly beat = input.required<number>();

  protected readonly state = signal<StageState>(START);
  /** Change à chaque étape (pour relancer un aboiement). */
  protected readonly stamp = computed(() => this.index() * 100 + this.beat());
  protected readonly confetti = CONFETTI;
  protected readonly rollers = [4, 16, 28, 40, 52, 64, 76, 88];
  protected readonly rays = [0, 30, 60, 90, 120, 150];
  /** Étincelles qui montent du portail. */
  protected readonly sparks = [18, 31, 44, 57, 70, 83].map((x, i) => ({ x, delay: -i * 0.23 }));

  private timers: ReturnType<typeof setTimeout>[] = [];

  protected readonly props = computed(() =>
    Object.entries(this.state().props).map(([id, p]) => ({ id, ...p }) as PropState & { id: string }),
  );
  protected readonly under = computed(() => this.props().filter((p) => p.under));
  protected readonly back = computed(() => this.props().filter((p) => !p.front && !p.under));
  protected readonly front = computed(() => this.props().filter((p) => p.front));

  constructor() {
    const release = inject(PaperClock).acquire();
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      release();
      this.clear();
    });
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let first = true;

    effect(() => {
      const index = this.index();
      const beat = this.beat();
      untracked(() => {
        this.clear();
        const { state, then } = resolve(IDS, index, beat, BEATS);
        if (reduced) {
          let s = state;
          for (let t = then; t; t = t.then) s = applyChange(s, t);
          this.state.set(s);
          return;
        }
        // Première image: tout le monde hors champ, puis ils entrent en scène.
        const delay = first ? 150 : 0;
        first = false;
        this.at(delay, () => this.state.set(state));
        let wait = delay;
        for (let t: Change['then'] = then; t; t = t.then) {
          const step = t;
          wait += step.after * 1000;
          this.at(wait, () => this.state.update((s) => applyChange(s, step)));
        }
      });
    });
  }

  /** Déplacement en paliers: une position par image (12/s), pas de glissé continu. */
  protected transition(p: PropState): string {
    const d = p.move ?? MOVE;
    const n = Math.max(1, Math.round(d * FPS));
    return ['left', 'top', 'width', 'height', 'clip-path'].map((k) => `${k} ${d}s steps(${n})`).join(', ');
  }

  /**
   * Découpe ce qui est passé sous le bord avant du trou d'un portail: un polygone (dans le repère de l'accessoire)
   * qui suit la demi-ellipse proche. L'accessoire ne bouge qu'en y: chaque point du polygone glisse en ligne droite,
   * donc la transition CSS de clip-path suit exactement celle de top.
   */
  protected holeClip(p: PropState): string | null {
    const hole = this.state().props[p.hole!];
    if (!hole) return null;
    const ph = p.h ?? 1;
    // Le portail: largeur w (% de la largeur), proportions 5:1 sur un plateau 16:9, posé par le bas en y.
    const height = (hole.w * 16) / 9 / 5;
    const cx = hole.x;
    const cy = hole.y - height / 2;
    const a = (hole.w / 2) * HOLE;
    const b = (height / 2) * HOLE;
    const left = p.x - p.w / 2;
    const top = p.y - ph;
    const pts = ['-50% -100%', '150% -100%'];
    for (let i = 0; i <= 10; i++) {
      const lx = 1.05 - (1.1 * i) / 10;
      const u = a > 0 ? (left + lx * p.w - cx) / a : 2;
      // Hors du trou: rien à couper.
      const y = Math.abs(u) < 1 ? cy + b * Math.sqrt(1 - u * u) : cy + 100;
      pts.push(`${(lx * 100).toFixed(2)}% ${(((y - top) / ph) * 100).toFixed(2)}%`);
    }
    return `polygon(${pts.join(', ')})`;
  }

  private at(ms: number, fn: () => void): void {
    if (ms <= 0) fn();
    else this.timers.push(setTimeout(fn, ms));
  }

  private clear(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
