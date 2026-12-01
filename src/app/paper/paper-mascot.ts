import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FPS, Mover, PaperClock } from './clock';
import type { MascotState } from './story';

/**
 * La mascotte Angular en papier découpé (SVG): un bouclier en deux pans, le visage, deux bras et deux
 * jambes épinglés. Contour noir épais, comme les dessins du bouvier. Origine (0, 0) = entre les pieds.
 */
@Component({
  selector: 'app-paper-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.left.%]': 'pos().x',
    '[style.top.%]': 'pos().y',
    '[style.height.%]': 'state().h',
  },
  template: `
    <svg viewBox="-135 -250 270 260" aria-hidden="true">
      <g [attr.transform]="body()">
        <!-- Jambes (derrière le bouclier) -->
        @for (leg of legs(); track $index) {
          <g [attr.transform]="'translate(' + leg.x + ' ' + -leg.lift + ')'">
            <path d="M0 -44 V -12" class="limb-line" />
            <path d="M0 -44 V -12" class="limb" />
            <ellipse cx="2" cy="-7" rx="15" ry="9" class="shoe" />
          </g>
        }
        <!-- Bras -->
        @for (arm of arms(); track $index) {
          <g [attr.transform]="'translate(' + arm.x + ' ' + arm.y + ') rotate(' + arm.a + ')'">
            <path d="M0 0 Q 4 20 0 38" class="limb-line" />
            <path d="M0 0 Q 4 20 0 38" class="limb" />
            <circle cx="0" cy="44" r="11" class="hand" />
            @if (arm.holds === 'cocktail') {
              <g transform="translate(0 44) rotate(-90)">
                <g [attr.transform]="'rotate(' + -arm.a + ')'">
                  <path d="M-14 -40 L14 -40 L2 -22 V -6 M-8 -4 H 10" class="glass" />
                  <path d="M-11 -37 L11 -37 L2 -25 Z" fill="#ff5fa2" />
                  <circle cx="12" cy="-40" r="5" fill="#ffa53b" stroke="#1d1220" stroke-width="2.5" />
                </g>
              </g>
            }
            @if (arm.holds === 'wand') {
              <!-- Baguette magique: elle suit le bras; étoile au bout, étincelles qui s'en échappent -->
              <g transform="translate(0 44)">
                <path d="M0 4 V 96" class="wand-line" />
                <path d="M0 4 V 96" class="wand" />
                <path d="M0 80 V 96" class="wand-tip" />
                <g [attr.transform]="'translate(0 114) rotate(' + frameNo() * 15 + ')'">
                  <polygon [attr.points]="star(22, 9)" class="wand-star" />
                </g>
                @for (sp of sparkles(); track $index) {
                  <polygon
                    [attr.transform]="'translate(' + sp.x + ' ' + sp.y + ') rotate(' + sp.r + ')'"
                    [attr.points]="star(sp.s, sp.s * 0.35)"
                    [attr.class]="'sparkle ' + sp.c"
                  />
                }
              </g>
            }
            @if (arm.holds === 'book') {
              <g transform="translate(0 44)">
                <g [attr.transform]="'rotate(' + -arm.a + ')'">
                  <path d="M-34 -18 L0 -12 L34 -18 L34 14 L0 20 L-34 14 Z" class="book" />
                  <path d="M0 -12 V 20" stroke="#1d1220" stroke-width="3" />
                </g>
              </g>
            }
          </g>
        }
        <!-- Bouclier: deux pans, le cadre du visage, le visage -->
        <polygon points="0,-232 -104,-160 -74,-56 4,-20" class="left" />
        <polygon points="0,-232 104,-166 80,-60 4,-20" class="right" />
        <polygon points="-104,-160 -76,-133 78,-140 104,-166 80,-60 4,-20 -74,-56" class="rim" />
        <polygon points="0,-232 104,-166 80,-60 4,-20 -74,-56 -104,-160" class="outline" />
        <polygon points="-76,-134 78,-141 64,-64 9,-40 -53,-63" class="frame" />
        <polygon points="-64,-129 66,-136 55,-72 7,-50 -47,-68" class="face" />
        <!-- Expression -->
        @switch (face()) {
          @case ('tired') {
            <path d="M-31 -88 q 9 5 18 0 M19 -90 q 9 5 18 0" class="line" />
            <path d="M-4 -70 q 8 -4 16 0" class="line" />
            <rect x="-34" y="-112" width="20" height="7" rx="3.5" class="brow" transform="rotate(10 -24 -108)" />
            <rect x="19" y="-114" width="20" height="7" rx="3.5" class="brow" transform="rotate(-10 29 -110)" />
          }
          @case ('closed') {
            <path d="M-31 -90 q 9 7 18 0 M19 -92 q 9 7 18 0" class="line" />
            <path d="M-8 -76 q 12 12 24 0 z" class="mouth" />
            <rect x="-34" y="-114" width="20" height="7" rx="3.5" class="brow" />
            <rect x="19" y="-116" width="20" height="7" rx="3.5" class="brow" />
          }
          @case ('worried') {
            <ellipse cx="-22" cy="-88" rx="6" ry="9" class="eye" />
            <ellipse cx="28" cy="-90" rx="6" ry="9" class="eye" />
            <rect x="-35" y="-116" width="20" height="7" rx="3.5" class="brow" transform="rotate(-18 -25 -112)" />
            <rect x="18" y="-118" width="20" height="7" rx="3.5" class="brow" transform="rotate(18 28 -114)" />
            <ellipse cx="4" cy="-68" rx="6" ry="7" class="mouth" />
            <path [attr.transform]="'translate(0 ' + (frameNo() % 12) * 1.5 + ')'" d="M86 -150 q -9 14 0 18 q 9 -4 0 -18 z" class="drop" />
          }
          @case ('cool') {
            <path d="M-40 -100 H 46 L 42 -84 Q 30 -74 14 -84 L 10 -92 H -2 L -6 -84 Q -22 -74 -36 -84 Z" class="shades" />
            <path d="M-4 -72 q 12 8 22 -2" class="line" />
          }
          @default {
            <ellipse cx="-22" cy="-88" rx="5.5" ry="9" class="eye" />
            <ellipse cx="28" cy="-90" rx="5.5" ry="9" class="eye" />
            <rect x="-34" y="-113" width="20" height="7" rx="3.5" class="brow" />
            <rect x="19" y="-115" width="20" height="7" rx="3.5" class="brow" />
            <path d="M-9 -79 H 17 Q 15 -62 4 -62 Q -7 -62 -9 -79 Z" class="mouth" />
          }
        }
      </g>
    </svg>
  `,
  styleUrl: './paper-mascot.scss',
})
export class PaperMascot {
  readonly state = input.required<MascotState>();

  private readonly clock = inject(PaperClock);
  private readonly mover = new Mover(26);
  /** Changement de pose: certaines poses (lancer, révérence) se jouent une fois. */
  private poseAt = 0;

  constructor() {
    effect(() => {
      const { x, y } = this.state();
      untracked(() => this.mover.target(x, y, this.clock.now()));
    });
    effect(() => {
      this.state().pose;
      untracked(() => (this.poseAt = this.clock.now()));
    });
  }

  protected readonly frameNo = computed(() => this.clock.frame());
  private readonly t = computed(() => this.clock.frame() / FPS);

  /** En patrouille, la cible change sans arrêt: aller-retour, une pause devant chaque boîte. */
  private readonly patrolX = computed(() => {
    const s = this.state();
    if (s.pose !== 'patrol' || !s.patrol) return undefined;
    const [a, b] = s.patrol;
    const per = 1.6;
    const t = this.t();
    const leg = Math.floor(t / per);
    const k = Math.min(((t / per) % 1) / 0.6, 1);
    const stops = [a, a + (b - a) / 3, a + (2 * (b - a)) / 3, b, a + (2 * (b - a)) / 3, a + (b - a) / 3];
    const from = stops[leg % 6];
    const to = stops[(leg + 1) % 6];
    return { x: from + (to - from) * k, moving: k < 1, dir: Math.sign(to - from) };
  });

  protected readonly pos = computed(() => {
    const now = this.t();
    const p = this.mover.at(now);
    const patrol = this.patrolX();
    const x = patrol && !this.mover.moving(now) ? patrol.x : p.x;
    const hop = this.mover.climbing() && this.mover.moving(now) ? Math.sin(Math.PI * this.mover.progress(now)) * 7 : 0;
    return { x, y: p.y - hop };
  });

  private readonly walking = computed(() => {
    const now = this.t();
    return (this.mover.moving(now) && this.mover.horizontal()) || !!this.patrolX()?.moving;
  });

  protected readonly face = computed(() => {
    const s = this.state();
    if (s.pose === 'bow' && this.bowing()) return 'closed';
    if (s.holds === 'book') return 'closed';
    return s.mood === 'proud' ? 'happy' : s.mood;
  });

  private bowing(): boolean {
    return (this.t() - this.poseAt) % 4 < 1.6;
  }

  /** Corps: petit rebond à chaque pas, penché dans le sens de la marche, révérence. */
  protected readonly body = computed(() => {
    const f = this.clock.frame();
    const s = this.state();
    let tilt = 0;
    let dy = 0;
    if (this.walking()) {
      dy = f % 2 ? -5 : 0;
      tilt = 5 * (this.patrolX()?.moving ? this.patrolX()!.dir : this.mover.direction());
    }
    if (s.pose === 'bow' && this.bowing()) tilt = 16;
    if (s.mood === 'cool') tilt = -4;
    return `translate(0 ${dy}) rotate(${tilt} 0 -20)`;
  });

  protected readonly legs = computed(() => {
    const f = this.clock.frame();
    const step = this.walking() ? (f % 4 < 2 ? 0 : 1) : -1;
    return [
      { x: -26, lift: step === 0 ? 7 : 0 },
      { x: 34, lift: step === 1 ? 7 : 0 },
    ];
  });

  /** Étoile à 4 branches (étincelle) ou 5 branches (bout de baguette): points d'un polygone centré. */
  protected star(outer: number, inner: number, n = outer > 20 ? 5 : 4): string {
    const pts: string[] = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = (Math.PI * i) / n - Math.PI / 2;
      pts.push(`${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(' ');
  }

  /** Étincelles de la baguette: chacune part du bout, s'éloigne en grandissant puis s'éteint. */
  protected readonly sparkles = computed(() => {
    const f = this.clock.frame();
    const life = 10;
    const colors = ['gold', 'pink', 'mint', 'gold', 'sky', 'pink', 'gold'];
    return colors.map((c, i) => {
      const k = ((f + i * 3) % life) / life;
      // Direction propre à chaque étincelle (et à chaque « tour »), en éventail autour du bout.
      const round = Math.floor((f + i * 3) / life);
      const a = ((i * 97 + round * 53) % 220) - 110;
      const d = 20 + k * 120;
      const rad = (a * Math.PI) / 180;
      return {
        x: Math.sin(rad) * d,
        y: 114 + Math.cos(rad) * d,
        r: f * 20 + i * 40,
        s: 16 * Math.sin(Math.PI * Math.min(k * 1.2, 1)) + 1,
        c,
      };
    });
  });

  /** Angles des bras (degrés, 0 = vers le bas, positif = sens horaire) selon la pose. */
  protected readonly arms = computed(() => {
    const s = this.state();
    const f = this.clock.frame();
    const since = this.t() - this.poseAt;
    const swing = this.walking() ? (f % 4 < 2 ? 12 : -12) : 0;
    let left = 32 + swing;
    let right = -32 + swing;
    switch (s.pose) {
      case 'wave':
        right = -150 + (f % 4 < 2 ? 18 : -10);
        break;
      case 'point':
        left = 105;
        break;
      case 'cheer':
        left = 155 + (f % 4 < 2 ? 8 : 0);
        right = -155 - (f % 4 < 2 ? 8 : 0);
        break;
      case 'throw':
        // Armer (0 – 0.4 s), lancer (0.4 – 0.6 s), puis le bras retombe.
        right = since < 0.4 ? -20 + 60 * (since / 0.4) : since < 0.7 ? -160 : -32;
        break;
      case 'bow':
        if (this.bowing()) {
          left = 10;
          right = -10;
        } else right = -150 + (f % 4 < 2 ? 18 : -10);
        break;
    }
    if (s.holds === 'cocktail') right = -95;
    // La baguette: bras levé, petits moulinets.
    if (s.holds === 'wand') right = -140 + [0, 16, 24, 10][f % 4];
    if (s.holds === 'book') {
      left = 140;
      right = -140;
    }
    if (s.mood === 'worried' && s.pose === 'patrol') {
      left = 150;
      right = -150 + (f % 2 ? 10 : 0);
    }
    return [
      { x: -82, y: -96, a: left, holds: undefined as MascotState['holds'] },
      { x: 84, y: -100, a: right, holds: s.holds },
    ];
  });
}
