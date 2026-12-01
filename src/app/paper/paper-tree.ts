import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FPS, PaperClock } from './clock';
import type { PropState } from './story';

/**
 * L'arbre des composants, en sapin de Noël: 15 ampoules (un arbre binaire: l'ampoule i a pour
 * enfants 2i+1 et 2i+2), reliées par la guirlande, et l'étoile au sommet.
 *
 * - zone.js (`sweep`): une ampoule touchée, et c'est tout l'arbre qui s'allume, de haut en bas.
 * - signaux: seules les ampoules de `flash` s'allument, l'une après l'autre.
 * `pulse` relance l'animation; `loop` la répète (un événement après l'autre); `checks` est le compteur.
 */
const NODES: { x: number; y: number; depth: number }[] = [
  { x: 100, y: 66, depth: 0 },
  { x: 78, y: 108, depth: 1 },
  { x: 122, y: 108, depth: 1 },
  { x: 58, y: 152, depth: 2 },
  { x: 87, y: 148, depth: 2 },
  { x: 113, y: 148, depth: 2 },
  { x: 142, y: 152, depth: 2 },
  { x: 36, y: 200, depth: 3 },
  { x: 56, y: 196, depth: 3 },
  { x: 77, y: 199, depth: 3 },
  { x: 92, y: 194, depth: 3 },
  { x: 108, y: 194, depth: 3 },
  { x: 123, y: 199, depth: 3 },
  { x: 144, y: 196, depth: 3 },
  { x: 164, y: 200, depth: 3 },
];
const WIRES = NODES.slice(1).map((n, i) => ({ from: NODES[Math.floor(i / 2)], to: n, parent: Math.floor(i / 2), child: i + 1 }));
const COLORS = ['#ff4d6d', '#ffd54a', '#4be3a0', '#6f8cff', '#f637e3'];
export const ALL_BULBS = NODES.map((_, i) => i);
/** Période d'un événement en boucle (s), et durée d'un flash. */
const LOOP = 2.4;
const FLASH = 0.55;

@Component({
  selector: 'app-paper-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 200 262" aria-hidden="true">
      <!-- Tronc (visible quand le pot n'est plus là): il s'évase en racines posées au sol, il tient tout seul -->
      <path
        d="M91 222 V243 Q90 252 72 259 Q83 261 90 257 Q95 262 100 258 Q105 262 110 257 Q117 261 128 259 Q110 252 109 243 V222 Z"
        class="trunk"
      />
      <path d="M96 230 v9 M104 236 v10 M98 249 q2 3 0 6" class="bark" />
      <!-- Trois étages de branches, découpés dans du papier vert -->
      <path d="M100 30 L172 228 Q100 240 28 228 Z" class="tier t3" />
      <path d="M100 30 L150 168 Q100 178 50 168 Z" class="tier t2" />
      <path d="M100 30 L130 112 Q100 120 70 112 Z" class="tier t1" />
      <!-- La guirlande: qui dépend de qui -->
      @for (w of wires; track $index) {
        <line [attr.x1]="w.from.x" [attr.y1]="w.from.y" [attr.x2]="w.to.x" [attr.y2]="w.to.y" class="wire" [class.hot]="lit()[w.parent] > 0.3 && lit()[w.child] > 0.3" />
      }
      @for (n of nodes; track $index; let i = $index) {
        <circle [attr.cx]="n.x" [attr.cy]="n.y" r="16" class="halo" [attr.fill]="colors[i % 5]" [attr.opacity]="lit()[i] * 0.55" />
        <ellipse [attr.cx]="n.x" [attr.cy]="n.y + 1" rx="8" ry="10" class="bulb" [attr.fill]="lit()[i] > 0.3 ? colors[i % 5] : '#5b5164'" />
        <rect [attr.x]="n.x - 4" [attr.y]="n.y - 12" width="8" height="5" class="cap" />
        @if (state().tags?.[i]; as tag) {
          <g [attr.transform]="'translate(' + (n.x - 23) + ' ' + (n.y + 22) + ') rotate(-6)'" class="sticker">
            <rect x="0" y="-9" width="46" height="18" rx="2" />
            <text x="23" y="4.5">{{ tag }}</text>
          </g>
        }
      }
      <!-- L'étoile (effect: en bout de chaîne) -->
      <circle cx="100" cy="24" r="22" class="halo" fill="#ffd54a" [attr.opacity]="state().star ? 0.6 : 0" />
      <path d="M100 6 L105 19 L119 19 L108 27 L112 41 L100 33 L88 41 L92 27 L81 19 L95 19 Z" class="star" [class.on]="state().star" />
      <!-- L'ampoule touchée: une petite étincelle -->
      @if (spark(); as s) {
        <path [attr.transform]="'translate(' + s.x + ' ' + s.y + ')'" d="M0 -18 L4 -5 L17 -8 L6 2 L13 14 L0 7 L-13 14 L-6 2 L-17 -8 L-4 -5 Z" class="spark" />
      }
    </svg>
    @if (state().checks !== undefined) {
      <span class="counter">composants vérifiés : <b>{{ count() }}</b></span>
    }
  `,
  styles: `
    :host { position: absolute; inset: 0; display: block; }
    svg { width: 100%; height: 100%; overflow: visible; display: block; }
    .trunk { fill: #8a5a32; stroke: #1d1220; stroke-width: 3.5; stroke-linejoin: round; }
    .bark { fill: none; stroke: #5e3a1e; stroke-width: 2.5; stroke-linecap: round; }
    .tier { stroke: #1d1220; stroke-width: 3.5; stroke-linejoin: round; }
    .t3 { fill: #2f7d4f; }
    .t2 { fill: #3a9660; }
    .t1 { fill: #49ad70; }
    .wire { stroke: #1d1220; stroke-width: 1.6; opacity: 0.55; }
    .wire.hot { stroke: #ffe36e; stroke-width: 3; opacity: 1; }
    .bulb { stroke: #1d1220; stroke-width: 2.2; }
    .cap { fill: #c9c2cf; stroke: #1d1220; stroke-width: 1.5; }
    .star { fill: #b8a25a; stroke: #1d1220; stroke-width: 2.5; stroke-linejoin: round; }
    .star.on { fill: #ffd54a; }
    .spark { fill: #fff6b0; stroke: #1d1220; stroke-width: 2; }
    .sticker rect { fill: #ffe36e; stroke: #1d1220; stroke-width: 1.5; }
    .sticker text { font: 700 12px var(--mono); text-anchor: middle; fill: #1d1220; }
    .counter {
      position: absolute;
      left: 96%;
      top: 8%;
      white-space: nowrap;
      font-family: var(--sans);
      font-weight: 700;
      font-size: 2cqw;
      color: #1d1220;
      background: #fbf6ea;
      border: 0.2cqw solid #1d1220;
      border-radius: 0.3cqw;
      padding: 0.3cqw 0.9cqw;
      box-shadow: 0.25cqw 0.35cqw 0 rgb(40 20 50 / 0.22);
      rotate: 3deg;
      b { font-family: var(--mono); font-size: 1.15em; color: #c2185b; }
    }
  `,
})
export class PaperTree {
  readonly state = input.required<PropState>();

  private readonly clock = inject(PaperClock);
  private startAt = -Infinity;

  protected readonly nodes = NODES;
  protected readonly wires = WIRES;
  protected readonly colors = COLORS;

  constructor() {
    // Seul un nouveau `pulse` relance l'allumage (pas un déplacement de l'arbre, par exemple).
    const pulse = computed(() => this.state().pulse);
    effect(() => {
      pulse();
      untracked(() => (this.startAt = this.clock.now()));
    });
  }

  private readonly t = computed(() => this.clock.frame() / FPS);

  /** Temps depuis le début de l'événement en cours (en boucle: depuis le dernier). */
  private readonly since = computed(() => {
    const s = this.t() - this.startAt;
    return this.state().loop && s > 0 ? s % LOOP : s;
  });

  /** Ordre d'allumage: tout l'arbre de haut en bas (zone.js), ou la liste `flash` (signaux). */
  private readonly delays = computed(() => {
    const p = this.state();
    const d = new Map<number, number>();
    if (p.sweep) NODES.forEach((n, i) => d.set(i, 0.25 + n.depth * 0.22));
    else (p.flash ?? []).forEach((n, i) => d.set(n, 0.25 + i * 0.28));
    return d;
  });

  /** Intensité de chaque ampoule (0..1) à l'image courante. */
  protected readonly lit = computed(() => {
    const p = this.state();
    const since = this.since();
    const steady = new Set(p.on ?? []);
    return NODES.map((_, i) => {
      const at = this.delays().get(i);
      const flashing = at !== undefined && p.pulse && since >= at && since < at + FLASH;
      // Avec les signaux, une ampoule allumée garde sa valeur: elle reste allumée (moins fort).
      const stays = at !== undefined && p.pulse && !p.sweep && since >= at;
      return flashing ? 1 : steady.has(i) || stays ? 0.6 : 0;
    });
  });

  protected readonly spark = computed(() => {
    const p = this.state();
    const s = this.since();
    if (p.touch === undefined || !p.pulse || s < 0 || s > 0.35) return undefined;
    return NODES[p.touch];
  });

  /** Le compteur: la valeur de départ, plus un tour d'arbre par événement en boucle. */
  protected readonly count = computed(() => {
    const p = this.state();
    const base = p.checks ?? 0;
    if (!p.loop) return base;
    const loops = Math.max(0, Math.floor((this.t() - this.startAt - 0.25) / LOOP));
    return base + loops * NODES.length;
  });
}
