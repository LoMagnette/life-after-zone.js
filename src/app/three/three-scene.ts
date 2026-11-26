import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  model,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import type { Mode, SceneHandle } from './scenes';

/**
 * Wrapper three.js. Le compteur « checks » est émis depuis la boucle d'animation
 * (hors de tout événement Angular): sans zone, ça fonctionne.
 */
@Component({
  selector: 'app-three-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './three-scene.scss',
  template: `
    <canvas #canvas (pointerdown)="onPointer($event)"></canvas>
  `,
})
export class ThreeScene {
  readonly scene = input.required<'dog' | 'mascot' | 'thinking' | 'grandpa' | 'hammer' | 'react' | 'stage' | 'tree' | 'graph'>();
  /** Scène « stage »: nom du script (voir STAGES dans stages.ts) et étape courante. */
  readonly stage = input<string | undefined>(undefined);
  readonly beat = input(0);
  readonly interactive = input(false);
  /** « walk-in »: la mascotte arrive en marchant (suite directe de la slide précédente). */
  readonly entrance = input<'walk-in' | undefined>(undefined);
  /** Moments clés émis par la scène (ex. « splash »), pour animer la page en même temps. */
  readonly cue = output<string>();

  /** Scène « tree »: zone.js ou signaux (un clic sur la scène bascule). */
  readonly mode = model<Mode>('zone');
  /** Scène « tree »: nombre de composants re-rendus depuis le dernier changement de mode. */
  readonly checks = output<number>();
  /** Scène « react »: humeur de la mascotte (choquée en zone.js, détendue en signaux)… */
  readonly mood = input<Mode | undefined>(undefined);
  /** …et un compteur: chaque augmentation est un re-rendu auquel elle réagit. */
  readonly pulse = input(0);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private handle?: SceneHandle;

  constructor() {
    const destroyRef = inject(DestroyRef);
    let raf = 0;
    let disposed = false;
    let renderer: { dispose(): void; forceContextLoss(): void } | undefined;

    // Mode et humeur suivent les inputs (et sont appliqués à la création de la scène).
    effect(() => {
      const m = this.mode();
      untracked(() => this.handle?.setMode?.(m));
    });
    effect(() => {
      const beat = this.beat();
      untracked(() => this.handle?.setBeat?.(beat));
    });
    effect(() => {
      const mood = this.mood();
      const pulse = this.pulse();
      if (mood) untracked(() => this.handle?.setMood?.(mood, pulse));
    });

    destroyRef.onDestroy(() => {
      disposed = true;
      cancelAnimationFrame(raf);
      this.handle?.dispose();
      renderer?.dispose();
      // Libère tout de suite le contexte WebGL (le navigateur en garde ~16 au maximum):
      // en passant vite d'une slide à l'autre, sinon les plus anciens sont perdus.
      renderer?.forceContextLoss();
    });

    afterNextRender(async () => {
      // three.js est chargé à la demande: ça évite de le mettre dans le bundle initial.
      const [THREE, scenes, stages] = await Promise.all([import('three'), import('./scenes'), import('./stages')]);
      if (disposed) return;

      const el = this.canvas().nativeElement;
      const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
      renderer = r;
      r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const threeScene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);

      const ctx = {
        THREE,
        scene: threeScene,
        camera,
        entrance: this.entrance(),
        onCue: (name: string) => this.cue.emit(name),
        onChecks: (n: number) => this.checks.emit(n),
      };
      const name = this.scene();
      this.handle =
        name === 'dog'
          ? scenes.dogScene(ctx)
          : name === 'stage'
            ? scenes.mascotScene(ctx, 'stage', stages.STAGES[this.stage() ?? '']?.())
          : name === 'mascot' || name === 'thinking' || name === 'grandpa' || name === 'hammer' || name === 'react'
            ? scenes.mascotScene(ctx, name === 'mascot' ? 'dance' : name === 'thinking' ? 'think' : name)
            : name === 'tree'
              ? scenes.treeScene(ctx)
              : scenes.graphScene(ctx);
      this.handle.setMode?.(this.mode());
      this.handle.setBeat?.(this.beat());
      const mood = this.mood();
      if (mood) this.handle.setMood?.(mood, this.pulse());

      const resize = () => {
        const { clientWidth: w, clientHeight: h } = this.host.nativeElement;
        if (!w || !h) return;
        r.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(this.host.nativeElement);
      destroyRef.onDestroy(() => ro.disconnect());
      resize();

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const clock = new THREE.Clock();
      const loop = () => {
        raf = requestAnimationFrame(loop);
        const dt = clock.getDelta();
        this.handle?.update(clock.elapsedTime * (reduced ? 0.2 : 1), dt);
        r.render(threeScene, camera);
      };
      loop();
    });
  }

  /**
   * Joue l'animation de sortie de la scène (s'il y en a une) avant de changer de slide.
   * Avec « réduire les animations », on passe directement.
   */
  playExit(): Promise<void> {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    return this.handle?.exit?.() ?? Promise.resolve();
  }

  protected onPointer(e: PointerEvent): void {
    if (this.scene() === 'tree' && this.interactive()) {
      this.mode.update((m) => (m === 'zone' ? 'signal' : 'zone'));
      return;
    }
    const rect = this.canvas().nativeElement.getBoundingClientRect();
    this.handle?.click?.(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
  }
}
