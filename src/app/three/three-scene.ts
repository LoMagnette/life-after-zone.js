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
  /**
   * Rendu « stop motion »: 12 images par seconde, et entre deux images la caméra et la lumière
   * bougent d'un poil, comme sur un vrai plateau. Ombres portées activées.
   */
  readonly stopMotion = input(false);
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
    let renderer: { dispose(): void } | undefined;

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
    });

    afterNextRender(async () => {
      // three.js est chargé à la demande: ça évite de le mettre dans le bundle initial.
      const [THREE, scenes, stages, clay] = await Promise.all([import('three'), import('./scenes'), import('./stages'), import('./clay')]);
      if (disposed) return;

      const el = this.canvas().nativeElement;
      const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
      renderer = r;
      r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const stopMotion = this.stopMotion();
      if (stopMotion) {
        r.shadowMap.enabled = true;
        r.shadowMap.type = THREE.PCFShadowMap;
      }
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
            ? scenes.mascotScene(ctx, 'stage', (clay.CLAY[this.stage() ?? ''] ?? stages.STAGES[this.stage() ?? ''])?.())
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
      const FPS = 12;
      let frame = -1;
      const shake = new THREE.Vector3();
      const loop = () => {
        raf = requestAnimationFrame(loop);
        const dt = clock.getDelta();
        const time = clock.elapsedTime * (reduced ? 0.2 : 1);
        if (!stopMotion) {
          this.handle?.update(time, dt);
          r.render(threeScene, camera);
          return;
        }
        // Une nouvelle image seulement tous les 1/12 s; entre deux, le canvas garde la précédente.
        const f = Math.floor(time * FPS);
        if (f === frame) return;
        const step = frame < 0 ? 1 / FPS : (f - frame) / FPS;
        frame = f;
        this.handle?.update(f / FPS, step);
        // Les lumières peuvent changer (le plateau remplace celles de la scène): on les recompte à chaque image.
        const lights: { isLight?: boolean; intensity: number }[] = [];
        threeScene.traverse((o) => {
          if ((o as unknown as { isLight?: boolean }).isLight) lights.push(o as unknown as { intensity: number });
        });
        const base = lights.map((l) => l.intensity);
        // Le « boil »: caméra et lumières jamais tout à fait au même endroit d'une image à l'autre.
        const j = (k: number) => {
          const x = Math.sin(f * 12.9898 + k * 78.233) * 43758.5453;
          return (x - Math.floor(x)) * 2 - 1;
        };
        const saved = camera.position.clone();
        const savedQ = camera.quaternion.clone();
        shake.set(j(1), j(2), 0).multiplyScalar(reduced ? 0 : 0.012);
        camera.position.add(shake);
        camera.rotateZ(j(3) * (reduced ? 0 : 0.0015));
        lights.forEach((l, i) => (l.intensity = base[i] * (1 + j(4 + i) * 0.025)));
        r.render(threeScene, camera);
        camera.position.copy(saved);
        camera.quaternion.copy(savedQ);
        lights.forEach((l, i) => (l.intensity = base[i]));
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
