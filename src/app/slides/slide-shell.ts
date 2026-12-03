import { Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ThreeScene } from '../three/three-scene';
import { Deck } from '../deck';
import { SLIDES, beatsOf } from './slides.data';
import { PaperStage } from '../paper/paper-stage';

/** Pseudo-aléatoire déterministe dans [0, 1[, pour que l'animation soit toujours la même. */
function pseudo(i: number, k: number): number {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

@Component({
  selector: 'app-slide-shell',
  imports: [ThreeScene, PaperStage],
  host: { '(document:keydown)': 'onKey($event)' },
  styleUrl: './slide-shell.scss',
  template: `
    <div class="viewport">
      <main class="stage" [class.has-notes]="showNotes()">
        <!-- Le plateau en papier: commun à toutes les slides, il se transforme de l'une à l'autre. -->
        <app-paper-stage [index]="index()" [beat]="beat()" />
        @if (slide(); as s) {
          @switch (s.kind) {
            @case ('title') {
              @if (s.stage) {
                <app-three-scene class="bg" scene="stage" [stage]="s.stage" aria-hidden="true" />
              } @else if (s.mascot) {
                <app-three-scene class="bg" scene="mascot" />
              }
              <section class="slide title">
                <h1>{{ s.title }}</h1>
                <p class="subtitle">{{ s.subtitle }}</p>
                <p class="meta">{{ s.meta }}</p>
              </section>
            }
            @case ('image') {
              <div class="bg backdrop" [class.fx-flashback]="s.effect === 'flashback'" [class.fx-spotlight]="s.effect === 'spotlight'">
                <img [src]="s.image" [alt]="s.alt" />
                @switch (s.effect) {
                  @case ('flashback') {
                    <i class="beam"></i>
                    @for (m of motes; track $index) {
                      <i class="mote" [style.--x]="m.x" [style.--y]="m.y" [style.--s.cqw]="m.size" [style.--d.s]="m.dur" [style.--w.s]="m.delay" [style.--dx.cqw]="m.dx"></i>
                    }
                    <i class="grain"></i>
                    <i class="bar top"></i>
                    <i class="bar bottom"></i>
                  }
                  @case ('spotlight') {
                    <i class="ping"></i>
                    @for (q of marks; track $index) {
                      <b class="qm" [style.--x]="q.x" [style.--s.cqw]="q.size" [style.--d.s]="q.dur" [style.--w.s]="q.delay" [style.--dx.cqw]="q.dx" [style.--rot.deg]="q.rot">?</b>
                    }
                    <i class="dark"></i>
                  }
                }
              </div>
              @if (s.text) {
                <section class="slide overlay" [class.late]="s.effect === 'spotlight'">
                  <p class="ask">{{ s.text }}</p>
                  @if (s.caption) {
                    <p class="caption">{{ s.caption }}</p>
                  }
                </section>
              }
            }
            @case ('memory') {
              <div class="bg backdrop fx-flashback stage" role="img" [attr.aria-label]="s.alt">
                <app-three-scene class="film" [scene]="s.scene" />
                <i class="beam"></i>
                @for (m of motes; track $index) {
                  <i class="mote" [style.--x]="m.x" [style.--y]="m.y" [style.--s.cqw]="m.size" [style.--d.s]="m.dur" [style.--w.s]="m.delay" [style.--dx.cqw]="m.dx"></i>
                }
                <i class="grain"></i>
                <i class="bar top"></i>
                <i class="bar bottom"></i>
              </div>
            }
            @case ('stage') {
              <app-three-scene class="bg" scene="stage" [stage]="s.stage" [beat]="beat()" role="img" [attr.aria-label]="s.alt" />
              @if (s.number) {
                <section class="slide section stage-chapter">
                  <span class="number">{{ s.number }}</span>
                  <h2>{{ s.title }}</h2>
                </section>
              }
            }
            @case ('ask') {
              <app-three-scene
                class="bg neutral"
                scene="thinking"
                [entrance]="walkIn() ? 'walk-in' : undefined"
                (cue)="splashed.set($event === 'splash')"
              />
              <!-- Le texte est découpé en lettres pour éclater quand le bloc JS tombe dessus. -->
              <section class="slide overlay" [class.splash]="splashed()">
                <p class="ask" [attr.aria-label]="s.text">
                  @for (w of words(s.text, 0); track $index; let last = $last) {
                    <span class="word" aria-hidden="true">@for (l of w; track $index) {<span class="letter" [style.--dx.cqw]="l.dx" [style.--dy.cqw]="l.dy" [style.--r.deg]="l.r" [style.--w.ms]="l.delay">{{ l.ch }}</span>}</span>{{ last ? '' : ' ' }}
                  }
                </p>
                @if (s.caption) {
                  <p class="caption" [attr.aria-label]="s.caption">
                    @for (w of words(s.caption, 40); track $index; let last = $last) {
                      <span class="word" aria-hidden="true">@for (l of w; track $index) {<span class="letter" [style.--dx.cqw]="l.dx" [style.--dy.cqw]="l.dy" [style.--r.deg]="l.r" [style.--w.ms]="l.delay">{{ l.ch }}</span>}</span>{{ last ? '' : ' ' }}
                    }
                  </p>
                }
              </section>
            }
            @case ('paper') {
              <!-- Cartes en papier posées sur le plateau: le titre, puis une ligne par étape. -->
              <section class="slide paper" [class.hero]="s.hero" [class.with-qr]="!!s.qr">
                <div class="card heading">
                  @if (s.logo) {
                    <img class="logo" [src]="s.logo.icon" [alt]="s.logo.text" width="447" height="447" />
                  }
                  @if (s.hero) {
                    <h1>{{ s.title }}</h1>
                  } @else {
                    <h2>{{ s.title }}</h2>
                  }
                  @if (s.subtitle) {
                    <p class="subtitle">{{ s.subtitle }}</p>
                  }
                  @if (s.meta) {
                    <p class="meta">{{ s.meta }}</p>
                  }
                </div>
                @if (s.items) {
                  <ul [class.mono]="s.mono">
                    @for (item of s.items; track $index; let i = $index) {
                      <li class="card strip" [class.shown]="s.beats === 0 || i < beat()">{{ item }}</li>
                    }
                  </ul>
                }
                @if (s.socials) {
                  <ul class="socials">
                    @for (g of s.socials; track g.text) {
                      <li class="card social">
                        @for (icon of g.icons; track icon) {
                          <img [src]="icon" alt="" width="64" height="64" />
                        }
                        <span>{{ g.text }}</span>
                      </li>
                    }
                  </ul>
                }
                @if (s.qr) {
                  <figure class="card qr">
                    <img [src]="s.qr.icon" [alt]="'QR code : ' + s.qr.text" width="450" height="450" />
                    <figcaption>{{ s.qr.text }}</figcaption>
                  </figure>
                }
              </section>
            }
            @case ('workshop') {
              <app-three-scene class="bg" [scene]="s.scene" role="img" [attr.aria-label]="s.alt" />
            }
            @case ('section') {
              <section class="slide section">
                <span class="number">{{ s.number }}</span>
                <h2>{{ s.title }}</h2>
                @if (s.subtitle) {
                  <p class="subtitle">{{ s.subtitle }}</p>
                }
              </section>
            }
            @case ('bullets') {
              <section class="slide">
                <h2>{{ s.title }}</h2>
                <ul>
                  @for (item of s.items; track item) {
                    <li>{{ item }}</li>
                  }
                </ul>
              </section>
            }
            @case ('about') {
              <section class="slide about">
                <div class="portrait">
                  <img [src]="s.photo" [alt]="s.title" width="640" height="640" />
                </div>
                <div class="who">
                  <h2>{{ s.title }}</h2>
                  <ul class="facts">
                    @for (f of s.facts; track f.icon; let i = $index) {
                      <li [style.--i]="i"><img [src]="f.icon" [alt]="f.text" width="160" height="160" /></li>
                    }
                  </ul>
                  <ul class="socials">
                    @for (g of s.socials; track g.text; let i = $index) {
                      <li [style.--i]="i">
                        <span class="icons">
                          @for (icon of g.icons; track icon) {
                            <img [src]="icon" alt="" width="64" height="64" />
                          }
                        </span>
                        <span>{{ g.text }}</span>
                      </li>
                    }
                  </ul>
                </div>
              </section>
            }
            @case ('quote') {
              <section class="slide quote">
                <blockquote>{{ s.text }}</blockquote>
                @if (s.caption) {
                  <p class="caption">{{ s.caption }}</p>
                }
              </section>
            }
            @case ('code') {
              @if (s.stage) {
                <app-three-scene class="bg" scene="stage" [stage]="s.stage" [beat]="beat()" aria-hidden="true" />
              }
              <section class="slide" [class.code-side]="!!s.stage">
                @if (s.title) {
                  <h2>{{ s.title }}</h2>
                }
                <span class="file">{{ s.file }}</span>
                <pre class="code">{{ s.code }}</pre>
                @if (s.caption) {
                  <p class="caption">{{ s.caption }}</p>
                }
              </section>
            }
            @case ('scene') {
              <app-three-scene class="bg" [scene]="s.scene" [interactive]="true" [(mode)]="treeMode" (checks)="treeChecks.set($event)" />
              @if (s.scene === 'tree') {
                <!-- La mascotte, à côté du compteur, le regarde: effrayée en zone.js, détendue avec les signaux. -->
                <div class="tree-hud">
                  <app-three-scene class="hud-mascot" scene="react" [mood]="treeMode()" [pulse]="treeChecks()" aria-hidden="true" />
                  <button class="tree-counter" [class.signal]="treeMode() === 'signal'" (click)="toggleTreeMode()">
                    <span class="mode">{{ treeMode() === 'zone' ? 'zone.js' : 'signaux' }}</span>
                    <strong>{{ treeChecks() }}</strong>
                    <span class="label">composants re-rendus</span>
                  </button>
                </div>
              }
              @if (s.scene === 'graph') {
                <!-- Le graphe vu par la mascotte: détendue, elle hoche la tête à chaque propagation. -->
                <app-three-scene class="graph-buddy" scene="react" mood="signal" [pulse]="treeChecks()" aria-hidden="true" />
              }
              <section class="slide scene">
                @if (s.title) {
                  <h2>{{ s.title }}</h2>
                }
                @if (s.hint) {
                  <p class="caption">{{ s.hint }}</p>
                }
              </section>
            }
          }
        }
      </main>

      @if (showNotes()) {
        <aside class="notes">
          <h3>Notes ({{ index() + 1 }}/{{ total }})</h3>
          <p>{{ slide().notes || '—' }}</p>
        </aside>
      }

      @if (overview()) {
        <div class="overview" (click)="overview.set(false)">
          @for (s of slides; track s.id; let i = $index) {
            <button [class.current]="i === index()" (click)="go(i + 1)">
              <small>{{ i + 1 }}</small>
              {{ label(s) }}
            </button>
          }
        </div>
      }

      <div class="progress" [style.width.%]="progress()"></div>
      <div class="hint">← → naviguer · N notes · O aperçu · D démo · F plein écran</div>
    </div>
  `,
})
export class SlideShell {
  private readonly router = inject(Router);
  private readonly deck = inject(Deck);

  /** Paramètre de route :n, grâce à withComponentInputBinding(). */
  readonly n = input.required<string>();

  protected readonly slides = SLIDES;
  protected readonly total = SLIDES.length;
  /** Poussières dans le faisceau du projecteur et points d'interrogation qui montent du public: valeurs fixes. */
  protected readonly motes = Array.from({ length: 26 }, (_, i) => ({
    x: pseudo(i, 1) * 70,
    y: 10 + pseudo(i, 2) * 80,
    size: 0.25 + pseudo(i, 3) * 0.45,
    dur: 7 + pseudo(i, 4) * 8,
    delay: -pseudo(i, 5) * 12,
    dx: 4 + pseudo(i, 6) * 8,
  }));
  protected readonly marks = Array.from({ length: 9 }, (_, i) => ({
    x: 4 + pseudo(i, 7) * 88,
    size: 3 + pseudo(i, 8) * 4.5,
    dur: 7 + pseudo(i, 9) * 5,
    delay: 5 + i * 0.9 + pseudo(i, 10),
    dx: (pseudo(i, 11) - 0.5) * 10,
    rot: (pseudo(i, 12) - 0.5) * 40,
  }));
  protected readonly showNotes = signal(false);
  protected readonly overview = signal(false);

  protected readonly index = computed(() => {
    const parsed = Number.parseInt(this.n(), 10);
    return Number.isNaN(parsed) ? 0 : Math.min(Math.max(parsed - 1, 0), SLIDES.length - 1);
  });
  protected readonly slide = computed(() => SLIDES[this.index()]);
  protected readonly progress = computed(() => ((this.index() + 1) / SLIDES.length) * 100);

  constructor() {
    effect(() => this.deck.lastSlide.set(this.index() + 1));
  }

  protected label(s: (typeof SLIDES)[number]): string {
    if (s.kind === 'image') return s.text ?? s.alt;
    if (s.kind === 'memory' || s.kind === 'workshop') return s.alt;
    if (s.kind === 'stage') return s.title ?? s.alt;
    if (s.kind === 'scene') return s.title ?? s.alt ?? s.scene;
    if (s.kind === 'code') return s.title ?? s.file;
    return 'title' in s ? s.title : s.text;
  }

  /** Scène 3D de la slide courante (une seule à la fois). */
  private readonly scene3d = viewChild(ThreeScene);
  /** Une animation de sortie est en cours: un second appui la saute. */
  private exiting = false;
  /** La slide courante a été atteinte en suivant la mascotte (elle arrive en marchant). */
  protected readonly walkIn = signal(false);
  /** Slides « stage »: étape courante (→ avance les étapes avant de changer de slide). */
  protected readonly beat = signal(0);
  /** Le bloc JS vient de tomber sur le texte de la question. */
  protected readonly splashed = signal(false);
  /** Slide « Zone.js vs Signal »: mode courant (un clic sur la scène bascule) et compteur. */
  protected readonly treeMode = signal<'zone' | 'signal'>('zone');
  protected readonly treeChecks = signal(0);

  protected toggleTreeMode(): void {
    this.treeMode.update((m) => (m === 'zone' ? 'signal' : 'zone'));
  }

  /**
   * Lettres d'un texte, chacune avec sa trajectoire d'éclatement: elles partent loin du point
   * d'impact (en bas à droite), vers le haut et vers la gauche, en tournant.
   */
  protected words(text: string, seed: number): { ch: string; dx: number; dy: number; r: number; delay: number }[][] {
    const total = Math.max(text.replace(/ /g, '').length - 1, 1);
    let i = 0;
    return text.split(' ').map((word) =>
      [...word].map((ch) => {
        const spread = i / total; // 0 = début (loin du bloc), 1 = fin (sous le bloc)
        const k = i++ + seed;
        return {
          ch,
          dx: -6 - pseudo(k, 11) * 16 + spread * 10,
          dy: -10 - pseudo(k, 12) * 18,
          r: (pseudo(k, 13) - 0.5) * 540,
          delay: Math.round((1 - spread) * 90 + pseudo(k, 14) * 60),
        };
      }),
    );
  }

  /** « Zone.js vs Signal » se joue en deux temps: zone.js, puis signaux, puis slide suivante. */
  private isTreeSlide(): boolean {
    const s = this.slide();
    return s?.kind === 'scene' && s.scene === 'tree';
  }

  private beats(s: (typeof SLIDES)[number] | undefined): number {
    return beatsOf(s);
  }

  /** Slide précédente; sur l'arbre en mode signaux, on revient d'abord à zone.js. */
  protected previous(): void {
    if (this.isTreeSlide() && this.treeMode() === 'signal') return this.treeMode.set('zone');
    if (this.beats(this.slide()) > 0 && this.beat() > 0) return this.beat.update((b) => b - 1);
    this.go(this.index());
  }

  /** Slide suivante; sur le souvenir, la mascotte joue d'abord sa sortie. */
  protected next(): void {
    if (this.isTreeSlide() && this.treeMode() === 'zone') return this.treeMode.set('signal');
    const s = this.slide();
    if (this.beat() < this.beats(s)) return this.beat.update((b) => b + 1);
    const target = this.index() + 2;
    const kind = this.slide()?.kind;
    if ((kind !== 'memory' && kind !== 'ask' && kind !== 'workshop') || this.exiting) return this.go(target);
    this.exiting = true;
    const timeout = new Promise<void>((done) => setTimeout(done, 5000));
    void Promise.race([this.scene3d()?.playExit() ?? Promise.resolve(), timeout]).then(() => {
      if (!this.exiting) return;
      // Souvenir → question: la « caméra » glisse d'un écran et la mascotte continue sa marche.
      // Question → marteau: la scène finit déjà dans la pose de la slide suivante, simple fondu.
      // Marteau → arbre: on a plongé dans le microscope, l'arbre s'ouvre en iris depuis le verre.
      // (voir withViewTransitions dans app.config.ts)
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const transition = kind === 'memory' ? 'pan-right' : kind === 'ask' ? 'crossfade' : 'iris';
      if (!reduced) document.documentElement.classList.add(transition);
      this.go(target);
      this.walkIn.set(kind === 'memory' && !reduced);
    });
  }

  protected go(n: number): void {
    this.exiting = false;
    this.walkIn.set(false);
    this.splashed.set(false);
    this.treeMode.set('zone');
    this.treeChecks.set(0);
    this.beat.set(0);
    const target = Math.min(Math.max(n, 1), SLIDES.length);
    this.overview.set(false);
    void this.router.navigate(['/slides', target]);
  }

  /** La démo live: une seule page, le chenil. En fondu (voir withViewTransitions dans app.config.ts). */
  protected openDemo(): void {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('crossfade');
    void this.router.navigate(['/demo']);
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
      case ' ':
        e.preventDefault();
        return this.next();
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        return this.previous();
      case 'Home':
        return this.go(1);
      case 'End':
        return this.go(SLIDES.length);
      case 'n':
      case 'N':
        return this.showNotes.update((v) => !v);
      case 'o':
      case 'O':
      case 'Escape':
        return this.overview.update((v) => (e.key === 'Escape' ? false : !v));
      case 'd':
      case 'D':
        return this.openDemo();
      case 'f':
      case 'F':
        void (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen());
    }
  }
}
