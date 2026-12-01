import type * as T from 'three';
import {
  BONK,
  CHILL,
  CURIOUS,
  type Expression,
  FLOOR_Y,
  FOCUSED,
  GRAVITY,
  IDEA,
  NEUTRAL_FACE,
  SQUEEZED,
  STEP_RATE,
  type StageRig,
  type StageScript,
  buildDogHead,
  buildMicroscope,
  floorShadow,
  lerpExpression,
  questionMarkMesh,
  questionMarks,
  sweatDrops,
} from './scenes';

/**
 * Slides « stage »: la mascotte joue chaque slide, étape par étape (→), presque sans texte.
 * Chaque entrée de STAGES est une fabrique: une nouvelle visite de la slide repart de zéro.
 *
 * Repères: caméra en (0, 0, 10), champ ≈ ±8.3 en x et ±4.7 en y au plan z = 0, sol en y = -3.1.
 * La mascotte mesure 5.6 de haut; son pivot est aux pieds.
 */
export const STAGES: Record<string, () => StageScript> = {
  'chapter-2': () => chapter('calendar'),
  'chapter-3': () => chapter('bulb'),
  'chapter-4': () => chapter('bucket'),
  'chapter-5': () => chapter('clipboard'),
  'chapter-6': () => chapter('toolbox'),
  'chapter-7': () => chapter('telescope'),
  price,
  versions,
  triggers,
  config,
  watchdog,
  'one-line': oneLine,
  traps,
  fetch: fetchStage,
  form: formStage,
  stairs,
  hybrid,
  selectorless,
  mutations,
  three: threeThings,
  finale,
};

type ThreeModule = typeof import('three');

// ---------------------------------------------------------------- outils
export const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
export const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 → 1 avec un rebond élastique (apparition « pop »). */
export const pop = (x: number) => {
  const t = clamp01(x);
  return t === 0 ? 0.001 : 1 - Math.exp(-t * 6) * Math.cos(t * 12);
};
/** Une échelle jamais nulle (three.js n'aime pas les matrices dégénérées). */
export const size = (k: number) => Math.max(k, 0.001);

/** Pose de base, à surcharger: debout, de face, bras au repos. */
export function stand(rig: StageRig, x: number, turn = 0): void {
  rig.pivot.position.set(x, rig.baseY, 0);
  rig.pivot.rotation.set(0, turn, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.body.scale.set(1, 1, 1);
  rig.uniforms.uArmA.value = -0.05;
  rig.uniforms.uArmB.value = 0.1;
  rig.uniforms.uLegs.value.set(0, 0);
}

/** Marche: petits sauts et jambes alternées (amount 0..1). Retourne la hauteur du saut. */
export function walkCycle(rig: StageRig, t: number, amount: number): number {
  const step = Math.sin(Math.PI * t * STEP_RATE);
  rig.uniforms.uLegs.value.set(Math.max(0, step) * amount, Math.max(0, -step) * amount);
  rig.uniforms.uArmA.value += step * 0.3 * amount;
  rig.uniforms.uArmB.value -= step * 0.3 * amount;
  rig.pivot.rotation.z -= step * 0.05 * amount;
  return Math.abs(step) * 0.2 * amount;
}

/** Déplacement de `from` à `to` entre t0 et t1 en marchant (départ et arrêt en douceur). */
export function walkTo(rig: StageRig, t: number, t0: number, t1: number, from: number, to: number): void {
  const k = clamp01((t - t0) / (t1 - t0));
  rig.pivot.position.x = lerp(from, to, ease(k));
  const walking = t > t0 && t < t1 ? Math.sin(Math.PI * k) : 0;
  rig.pivot.position.y += walkCycle(rig, t - t0, walking);
}

/**
 * Un bras « rigide » qui suit le bras du shader (même épaule, même angle), avec un support à la main
 * mesuré en unités du monde et gardé droit: on y pose les objets tenus.
 */
export function hand(rig: StageRig, side: 'A' | 'B'): { holder: T.Group; sync(upright?: boolean): void } {
  const { THREE } = rig;
  const shoulder = side === 'A' ? rig.shoulderA : rig.shoulderB;
  const grip = side === 'A' ? rig.gripA : rig.gripB;
  const arm = new THREE.Group();
  arm.position.set(shoulder.x, shoulder.y, 0);
  rig.mesh.add(arm);
  // La main, un peu en avant du corps: les objets tenus passent devant le bouclier.
  const at = new THREE.Group();
  at.position.set(grip.x - shoulder.x, grip.y - shoulder.y, 40);
  arm.add(at);
  const holder = new THREE.Group();
  holder.scale.setScalar(1 / rig.mesh.scale.x);
  at.add(holder);
  return {
    holder,
    sync(upright = true) {
      const angle = side === 'A' ? rig.uniforms.uArmA.value : rig.uniforms.uArmB.value;
      arm.rotation.z = angle;
      holder.rotation.z = upright ? -angle : 0;
    },
  };
}

export type Draw = (ctx: CanvasRenderingContext2D, W: number, H: number) => void;
export type Sign = T.Mesh & { redraw(draw?: Draw): void };

/** Un panneau plat dessiné sur un canvas (texte, icônes), en unités du monde (128 px par unité). */
export function sign(THREE: ThreeModule, opts: { w: number; h: number; draw: Draw; lit?: boolean }): Sign {
  const W = Math.round(opts.w * 128);
  const H = Math.round(opts.h * 128);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const material = opts.lit
    ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 })
    : new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.w, opts.h), material) as unknown as Sign;
  let draw = opts.draw;
  mesh.redraw = (next) => {
    if (next) draw = next;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);
    draw(ctx, W, H);
    tex.needsUpdate = true;
  };
  mesh.redraw();
  // La police web arrive parfois après le premier dessin.
  document.fonts?.ready.then(() => mesh.redraw(), () => undefined);
  return mesh;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export const SANS = 'Dosis, system-ui, sans-serif';
export const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Police qui tient dans `maxW` px: on part de `px` et on réduit si besoin. */
export function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, family: string, maxW: number): void {
  ctx.font = `${weight} ${px}px ${family}`;
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = `${weight} ${Math.floor((px * maxW) / w)}px ${family}`;
}

/** Étiquette en forme de pilule (texte centré, bordure colorée). */
function pill(THREE: ThreeModule, text: string, color: string, w = 2.4, h = 0.7): Sign {
  return sign(THREE, {
    w,
    h,
    draw(ctx, W, H) {
      roundRect(ctx, 6, 6, W - 12, H - 12, (H - 12) / 2);
      ctx.fillStyle = '#17151f';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.fillStyle = color;
      fitFont(ctx, text, 600, Math.round(H * 0.46), MONO, W - H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, W / 2, H / 2 + 2);
    },
  });
}

/** Chute avec rebond sur le sol. `bottom`: distance du pivot de l'objet à son point le plus bas. */
interface Falling {
  vx: number;
  vy: number;
  spin: number;
  bottom: number;
  resting: boolean;
}
function fall(obj: T.Object3D, f: Falling, dt: number, floor = FLOOR_Y): void {
  if (f.resting) return;
  f.vy += GRAVITY * dt;
  obj.position.x += f.vx * dt;
  obj.position.y += f.vy * dt;
  obj.rotation.z += f.spin * dt;
  if (obj.position.y - f.bottom <= floor) {
    obj.position.y = floor + f.bottom;
    f.vy *= -0.32;
    f.vx *= 0.5;
    f.spin *= 0.3;
    if (Math.abs(f.vy) < 0.5) f.resting = true;
  }
}

/** Visage + clignement. */
export function look(rig: StageRig, expr: Expression, blink = true): void {
  rig.face.set(expr, blink ? rig.blink : 0);
}

/** Décale les yeux d'une expression (regarder vers un point). */
export function gaze(expr: Expression, dx: number, dy: number): Expression {
  return expr.map((f, i) => (i === 2 || i === 3 ? [f[0] + dx, f[1] + dy, f[2], f[3], f[4]] : f)) as unknown as Expression;
}

export const HAPPY: Expression = [
  [0, 1.2, 1, 1, 0.05],
  [0, 1.2, 1, 1, -0.05],
  [0, 0.4, 1, 0.75, 0],
  [0, 0.4, 1, 0.75, 0],
  [0, 0.3, 1.15, 1.05, 0],
];
export const TIRED: Expression = [
  [0, -0.6, 1, 1, -0.12],
  [0, -0.6, 1, 1, 0.12],
  [0, -0.6, 1, 0.45, 0],
  [0, -0.6, 1, 0.45, 0],
  [0, -0.2, 0.7, 0.55, 0],
];
export const STRAIN: Expression = [
  [0.4, -1, 1, 1, -0.3],
  [-0.4, -1, 1, 1, 0.3],
  [0, -0.3, 1.1, 0.25, 0],
  [0, -0.3, 1.1, 0.25, 0],
  [0, -0.6, 0.9, 0.45, 0],
];
/** « Non. »: sourcils froncés, bouche pincée (le videur). */
export const STERN: Expression = [
  [0.5, -0.8, 1, 1, -0.25],
  [-0.5, -0.8, 1, 1, 0.25],
  [0, 0, 1, 0.8, 0],
  [0, 0, 1, 0.8, 0],
  [0, 0, 0.55, 0.4, 0],
];

// ---------------------------------------------------------------- ouvertures de chapitre
type ChapterProp = 'calendar' | 'bulb' | 'bucket' | 'clipboard' | 'toolbox' | 'telescope';
interface Prop {
  group: T.Group;
  update(time: number): void;
}

/**
 * Ouverture de chapitre: la mascotte arrive de la droite, un objet du chapitre apparaît dans sa main,
 * elle le brandit. Le numéro et le titre restent dans la page (à gauche).
 */
function chapter(kind: ChapterProp): StageScript {
  let held: ReturnType<typeof hand>;
  let item: Prop;
  return {
    setup(rig) {
      held = hand(rig, 'B');
      item = chapterProp(rig.THREE, kind);
      held.holder.add(item.group);
      floorShadow(rig.THREE, rig.scene, 2.8).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, _beat, t) {
      stand(rig, 2.8, -0.15);
      walkTo(rig, t, 0, 1.3, 10.5, 2.8);
      const raise = ease((t - 1.3) / 0.5);
      rig.uniforms.uArmB.value = lerp(rig.uniforms.uArmB.value, 1.05 + Math.sin(time * 1.6) * 0.04, raise);
      rig.uniforms.uArmA.value = lerp(rig.uniforms.uArmA.value, -0.1, raise);
      const hop = t > 1.3 && t < 1.8 ? Math.sin(((t - 1.3) / 0.5) * Math.PI) * 0.25 : 0;
      rig.pivot.position.y += hop + Math.sin(time * 1.4) * 0.02;
      item.group.scale.setScalar(size(pop((t - 1.35) / 0.6)));
      item.update(time);
      held.sync();
      // Elle regarde son objet, fière.
      look(rig, gaze(t < 1.3 ? NEUTRAL_FACE : HAPPY, 1.2 * raise, 1.2 * raise));
    },
  };
}

function chapterProp(THREE: ThreeModule, kind: ChapterProp): Prop {
  const g = new THREE.Group();
  const mat = (color: number, extra: T.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });
  const add = (geo: T.BufferGeometry, m: T.Material, x: number, y: number, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  switch (kind) {
    case 'calendar': {
      // Un calendrier dont la page passe de 21 à 22.
      add(new THREE.BoxGeometry(1.1, 1.2, 0.12), mat(0xf7f2fb), 0, 0.75);
      add(new THREE.BoxGeometry(1.1, 0.28, 0.14), mat(0xe90464), 0, 1.25);
      const page = sign(THREE, { w: 0.95, h: 0.85, draw: () => undefined });
      page.position.set(0, 0.62, 0.08);
      g.add(page);
      let shown = '';
      return {
        group: g,
        update(time) {
          const v = Math.floor(time / 2.2) % 2 === 0 ? '21' : '22';
          if (v !== shown) {
            shown = v;
            page.redraw((ctx, W, H) => {
              ctx.fillStyle = '#2b2838';
              ctx.font = `700 ${Math.round(H * 0.7)}px ${SANS}`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(v, W / 2, H / 2 + 6);
            });
          }
          const flip = (time % 2.2) / 2.2;
          page.rotation.x = flip < 0.08 ? Math.sin((flip / 0.08) * Math.PI) * 1.2 : 0;
        },
      };
    }
    case 'bulb': {
      // Une ampoule allumée: l'idée.
      const glass = mat(0xfff3b0, { emissive: 0xffd54a, emissiveIntensity: 1, transparent: true, opacity: 0.95 });
      add(new THREE.SphereGeometry(0.42, 28, 20), glass, 0, 0.85);
      add(new THREE.CylinderGeometry(0.2, 0.17, 0.32, 20), mat(0x9a9aa6, { metalness: 0.8, roughness: 0.3 }), 0, 0.33);
      const light = new THREE.PointLight(0xffd54a, 6, 6);
      light.position.set(0, 0.9, 0.3);
      g.add(light);
      return {
        group: g,
        update(time) {
          const k = 0.75 + 0.25 * Math.sin(time * 3);
          glass.emissiveIntensity = k;
          light.intensity = 5 * k;
        },
      };
    }
    case 'bucket': {
      // Un seau de données: des cubes qui sautillent.
      add(
        new THREE.CylinderGeometry(0.48, 0.36, 0.62, 24, 1, true),
        mat(0x6f8cff, { metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide }),
        0,
        0.45,
      );
      add(new THREE.CircleGeometry(0.36, 24), mat(0x3a4a9a), 0, 0.15).rotation.x = -Math.PI / 2;
      const colors = [0x4be3a0, 0xf637e3, 0x6f8cff, 0xffd54a, 0xa45bff];
      const cubes = colors.map((c, i) => ({
        m: add(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat(c, { emissive: c, emissiveIntensity: 0.3 }), (i - 2) * 0.16, 0.75),
        phase: i * 1.3,
      }));
      return {
        group: g,
        update(time) {
          for (const c of cubes) {
            c.m.position.y = 0.72 + Math.max(0, Math.sin(time * 2.4 + c.phase)) * 0.45;
            c.m.rotation.set(time + c.phase, time * 1.3, 0);
          }
        },
      };
    }
    case 'clipboard': {
      // Un formulaire dont les cases se cochent une à une.
      add(new THREE.BoxGeometry(0.95, 1.25, 0.06), mat(0x8a5a33), 0, 0.75);
      add(new THREE.BoxGeometry(0.4, 0.12, 0.1), mat(0xc3c7d1, { metalness: 0.8 }), 0, 1.36);
      const paper = sign(THREE, { w: 0.8, h: 1.02, draw: () => undefined });
      paper.position.set(0, 0.7, 0.04);
      g.add(paper);
      let ticks = -1;
      return {
        group: g,
        update(time) {
          const n = Math.floor((time % 4) / 0.9);
          if (n === ticks) return;
          ticks = n;
          paper.redraw((ctx, W, H) => {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, W, H);
            for (let i = 0; i < 3; i++) {
              const y = H * (0.22 + i * 0.27);
              ctx.strokeStyle = '#2b2838';
              ctx.lineWidth = 5;
              ctx.strokeRect(W * 0.1, y - 14, 28, 28);
              ctx.fillStyle = '#c9c4d6';
              ctx.fillRect(W * 0.3, y - 5, W * 0.55, 10);
              if (i < n) {
                ctx.strokeStyle = '#1fa86b';
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.moveTo(W * 0.1 + 4, y);
                ctx.lineTo(W * 0.1 + 12, y + 10);
                ctx.lineTo(W * 0.1 + 34, y - 18);
                ctx.stroke();
              }
            }
          });
        },
      };
    }
    case 'toolbox': {
      // Une caisse à outils, une clé qui dépasse.
      add(new THREE.BoxGeometry(1.1, 0.5, 0.5), mat(0xe90464), 0, 0.5);
      add(new THREE.BoxGeometry(1.12, 0.08, 0.52), mat(0xb0034e), 0, 0.72);
      add(new THREE.TorusGeometry(0.22, 0.04, 10, 24, Math.PI), mat(0x2b2838), 0, 0.78);
      const steel = mat(0xc3c7d1, { metalness: 0.85, roughness: 0.25 });
      const wrench = new THREE.Group();
      const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.04, 8, 16, Math.PI * 1.4), steel);
      jaw.position.y = 0.34;
      wrench.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.05), steel), jaw);
      wrench.position.set(0.32, 0.95, 0.1);
      g.add(wrench);
      return {
        group: g,
        update(time) {
          wrench.rotation.z = -0.4 + Math.sin(time * 2) * 0.08;
        },
      };
    }
    case 'telescope': {
      // Une longue-vue pointée vers le ciel, des étoiles qui scintillent.
      const tube = new THREE.Group();
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 20), mat(0x8514f5, { metalness: 0.3 }));
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 20), mat(0xe90464));
      t2.position.y = 0.72;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), mat(0xd4a24a, { metalness: 0.8, roughness: 0.3 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.42;
      tube.add(t1, t2, ring);
      tube.position.set(0, 0.6, 0);
      tube.rotation.z = -0.75;
      g.add(tube);
      const stars = Array.from({ length: 6 }, (_, i) => {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), mat(0xffffff, { emissive: 0xffe9a8, emissiveIntensity: 1 }));
        s.position.set(-0.4 + (i % 3) * 0.6, 2.2 + Math.floor(i / 3) * 0.55 + (i % 2) * 0.25, -0.5);
        g.add(s);
        return { s, phase: i * 1.7 };
      });
      return {
        group: g,
        update(time) {
          for (const st of stars) st.s.scale.setScalar(0.6 + 0.6 * Math.max(0, Math.sin(time * 2.5 + st.phase)));
        },
      };
    }
  }
}

// ---------------------------------------------------------------- 7 · Le prix
/**
 * Trois étapes:
 * 1. « Re-rendus invisibles »: elle repeint le même mur, encore et encore (de la même couleur).
 * 2. « Stack traces illisibles »: un rouleau de trace interminable se déroule, elle n'y comprend rien.
 * 3. « Bundle plus lourd »: une caisse « zone.js » lui tombe sur la tête, elle plie sous le poids.
 */
function price(): StageScript {
  let roller: ReturnType<typeof hand>;
  let wall: Sign;
  let rollerMesh: T.Group;
  let scroll: T.Group;
  let crate: T.Group;
  let sweat: ReturnType<typeof sweatDrops>;
  let marks: ReturnType<typeof questionMarks>;
  const CRATE_H = 2;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      // 1. Le mur et le rouleau à peinture.
      wall = sign(THREE, {
        w: 4.2,
        h: 5.2,
        lit: true,
        draw(ctx, W, H) {
          ctx.fillStyle = '#6f8cff';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          for (let y = 0; y < H; y += 64) ctx.fillRect(0, y, W, 4);
        },
      });
      wall.position.set(6.4, -0.5, -1.5);
      wall.scale.x = 0.8;
      scene.add(wall);
      roller = hand(rig, 'B');
      rollerMesh = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x8a5a33 }));
      handle.position.y = 0.4;
      // Manchon blanc avec une bande de peinture bleue (lisible devant le mur bleu).
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.75, 20), new THREE.MeshStandardMaterial({ color: 0xf7f2fb, roughness: 0.95 }));
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, 1.0, 0);
      const paint = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0x6f8cff, roughness: 0.6 }));
      paint.rotation.z = Math.PI / 2;
      paint.position.set(0, 1.0, 0);
      rollerMesh.add(handle, drum, paint);
      roller.holder.add(rollerMesh);

      // 2. Le rouleau de stack trace (déroulé en étirant le groupe vers le bas, ancré en haut).
      scroll = new THREE.Group();
      const paper = sign(THREE, {
        w: 2.4,
        h: 6,
        lit: true,
        draw(ctx, W, H) {
          ctx.fillStyle = '#f7f2e6';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#5b5670';
          ctx.font = `500 20px ${MONO}`;
          const lines = [
            'at ZoneDelegate.invokeTask (zone.js:402)',
            'at Zone.runTask (zone.js:173)',
            'at ZoneTask.invokeTask (zone.js:483)',
            'at invokeTask (zone.js:1600)',
            'at globalZoneAwareCallback (zone.js:1626)',
            'at Object.onInvokeTask (core.mjs:26490)',
          ];
          for (let i = 0, y = 40; y < H; i++, y += 32) ctx.fillText(lines[i % lines.length], 14, y);
        },
      });
      paper.position.y = -3;
      scroll.add(paper);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 16), new THREE.MeshStandardMaterial({ color: 0xe9dfc7 }));
      tube.rotation.z = Math.PI / 2;
      scroll.add(tube);
      scroll.position.set(4.4, 3.5, 0.4);
      scene.add(scroll);
      marks = questionMarks(THREE, scene, -0.6);

      // 3. La caisse zone.js.
      crate = new THREE.Group();
      crate.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, CRATE_H, 2.2), new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.8 })));
      const label = sign(THREE, {
        w: 3,
        h: 1.2,
        draw(ctx, W, H) {
          ctx.fillStyle = '#f7f2e6';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#e90464';
          ctx.font = `700 ${Math.round(H * 0.5)}px ${MONO}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('zone.js', W / 2, H * 0.42);
          ctx.fillStyle = '#5b5670';
          ctx.font = `600 ${Math.round(H * 0.22)}px ${MONO}`;
          ctx.fillText('+ 33 kB', W / 2, H * 0.8);
        },
      });
      label.position.z = 1.11;
      crate.add(label);
      crate.position.set(0, 12, 0);
      scene.add(crate);
      sweat = sweatDrops(THREE, rig.pivot);
      floorShadow(THREE, scene, 0).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 0, 0.1);
      let expr: Expression = TIRED;
      rig.pivot.position.y += Math.sin(time * 1.2) * 0.02;

      // 1. Repeindre le même mur, en boucle.
      const painting = beat === 1;
      if (painting) {
        const p = ease(t / 0.6);
        rig.pivot.position.x = lerp(0, 1.4, p);
        rig.pivot.rotation.y = lerp(0.1, 0.55, p);
        rig.uniforms.uArmB.value = 0.9 + Math.sin(time * 7) * 0.45; // haut, bas, haut, bas…
        rig.uniforms.uArmA.value = -0.15;
        expr = gaze(STRAIN, 1.5, 0.5);
      }
      rollerMesh.scale.setScalar(size(painting ? pop(t / 0.5) : 0));
      rollerMesh.rotation.z = -0.9; // le rouleau tendu vers le mur
      wall.scale.setScalar(size(painting ? ease(t / 0.4) : 0));
      roller.sync(false);

      // 2. La stack trace qui se déroule; elle se penche, perplexe.
      scroll.visible = beat === 2;
      scroll.scale.set(1, size(beat === 2 ? ease(t / 2.2) : 0), 1);
      if (beat === 2) {
        expr = gaze(CURIOUS, 1.4, -0.4);
        rig.pivot.rotation.y = 0.45;
        rig.body.rotation.x = 0.06;
      }
      marks.update(beat === 2 ? t - 1.6 : -1, beat === 2 ? 0 : 1);

      // 3. La caisse lui tombe sur la tête: elle plie, tremble, transpire.
      if (beat === 3) {
        const landAt = 0.55;
        const since = t - landAt;
        const bend = since >= 0 ? 0.16 + 0.05 * Math.exp(-since * 6) * Math.cos(since * 25) : 0;
        rig.body.scale.set(1 + bend * 0.5, 1 - bend, 1 + bend * 0.5);
        const onHead = rig.baseY + 5.6 * (1 - bend) + CRATE_H / 2;
        const k = clamp01(t / landAt);
        crate.position.set(0, since >= 0 ? onHead : lerp(12, onHead, k * k), 0);
        crate.rotation.z = since >= 0 ? 0.04 * Math.sin(time * 2) : 0;
        rig.uniforms.uArmA.value = 0.55;
        rig.uniforms.uArmB.value = 1.3;
        const strain = since >= 0 ? 1 : 0;
        const knock = Math.sin(time * 26) * 0.14 * strain;
        rig.uniforms.uLegs.value.set(Math.max(0, knock), Math.max(0, -knock));
        rig.pivot.position.x = Math.sin(time * 40) * 0.02 * strain;
        expr = since >= 0 ? lerpExpression(STRAIN, BONK, Math.exp(-since * 4)) : lerpExpression(TIRED, IDEA, k);
        sweat.update(time % 1.6, strain, time);
      } else {
        crate.position.y = 12;
        sweat.update(-1, 0, time);
      }
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 9 · Deux versions
/**
 * Deux pierres « 21 » et « 22 ».
 * 1. Saut sur 21: l'étiquette « zone.js » collée sur elle tombe (zoneless par défaut).
 * 2. Saut sur 22: un gros bouton « OnPush » sort du sol, elle appuie dessus.
 * 3. Toujours sur 22: un formulaire apparaît dans sa main (Signal Forms).
 */
function versions(): StageScript {
  let tag: Sign;
  let tagFall: Falling | undefined;
  let button: T.Group;
  let cap: T.Mesh;
  let held: ReturnType<typeof hand>;
  let form: Prop;
  const stones = [-2.8, 2.2];
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.2, 11.5); // un peu de recul: le saut et le bouton tiennent dans le cadre
      stones.forEach((x, i) => {
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.7, 0.6, 32),
          new THREE.MeshStandardMaterial({ color: i ? 0x8514f5 : 0xe90464, roughness: 0.5 }),
        );
        stone.position.set(x, FLOOR_Y + 0.3, 0);
        scene.add(stone);
        const num = sign(THREE, {
          w: 1.6,
          h: 0.9,
          draw(ctx, W, H) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.round(H * 0.8)}px ${SANS}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(i ? '22' : '21', W / 2, H / 2 + 4);
          },
        });
        num.position.set(x, FLOOR_Y + 0.3, 1.75);
        scene.add(num);
      });
      tag = pill(THREE, 'zone.js', '#6f8cff', 1.7, 0.55);
      scene.add(tag);
      button = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.4, 32), new THREE.MeshStandardMaterial({ color: 0x2b2838 }));
      cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 0.3, 32),
        new THREE.MeshStandardMaterial({ color: 0x4be3a0, emissive: 0x1f7a52, emissiveIntensity: 0.4 }),
      );
      cap.position.y = 0.3;
      const label = pill(THREE, 'OnPush', '#4be3a0', 1.9, 0.55);
      label.position.set(0, 1.0, 0.2);
      button.add(base, cap, label);
      button.position.set(5.9, FLOOR_Y, 0.6);
      scene.add(button);
      held = hand(rig, 'B');
      form = chapterProp(THREE, 'clipboard');
      held.holder.add(form.group);
    },
    update(rig, time, dt, beat, t) {
      const onStone = rig.baseY + 0.6;
      let expr: Expression = HAPPY;
      // Position selon l'étape: sol (0), pierre 21 (1), pierre 22 (2 et 3).
      const spots = [-5.0, stones[0], stones[1], stones[1]];
      const x0 = spots[Math.max(beat - 1, 0)];
      const x1 = spots[beat];
      stand(rig, x1, 0.15);
      const hopping = beat > 0 && beat < 3 ? clamp01(t / 0.7) : 1;
      rig.pivot.position.x = lerp(x0, x1, ease(hopping));
      const y0 = beat >= 2 ? onStone : rig.baseY;
      const y1 = beat >= 1 ? onStone : rig.baseY;
      rig.pivot.position.y = lerp(y0, y1, hopping) + Math.sin(Math.PI * hopping) * 1.4 + (hopping >= 1 ? Math.sin(time * 1.4) * 0.02 : 0);
      if (hopping < 1) {
        rig.uniforms.uArmA.value = 0.4;
        rig.uniforms.uArmB.value = 0.9;
        expr = IDEA;
      }
      const since = t - 0.7;
      const land = hopping >= 1 && beat > 0 && beat < 3 && since < 0.4 ? 0.06 * Math.exp(-since * 8) * Math.cos(since * 28) : 0;
      rig.body.scale.set(1 + land * 0.5, 1 - land, 1 + land * 0.5);

      // 1. L'étiquette zone.js collée sur la mascotte… tombe quand elle atterrit sur 21.
      if (beat === 0 || (beat === 1 && t < 0.7)) {
        tagFall = undefined;
        tag.position.set(rig.pivot.position.x + 1.4, rig.pivot.position.y + 2.2, 2.3);
        tag.rotation.set(0, 0, -0.25);
      } else if (beat === 1) {
        tagFall ??= { vx: 1.6, vy: 1.5, spin: -4, bottom: 0.2, resting: false };
        fall(tag, tagFall, Math.min(dt, 0.05));
        if (t < 1.4) expr = lerpExpression(HAPPY, IDEA, 0.6);
      }
      tag.visible = beat <= 1;

      // 2. Le bouton OnPush sort du sol; elle appuie dessus (bras baissé).
      const rise = beat === 2 ? ease((t - 0.7) / 0.4) : beat > 2 ? 1 : 0;
      button.position.y = FLOOR_Y - 1.4 * (1 - rise);
      button.visible = rise > 0.01;
      if (beat === 2 && t > 1.2) {
        const press = Math.max(0, Math.sin((t - 1.2) * 3));
        rig.uniforms.uArmB.value = 0.25 - press * 0.2;
        cap.position.y = 0.3 - press * 0.15;
        (cap.material as T.MeshStandardMaterial).emissiveIntensity = 0.4 + press;
        rig.pivot.rotation.y = 0.5;
        expr = gaze(FOCUSED, 1.5, -0.8);
      }

      // 3. Le formulaire (Signal Forms) apparaît dans la main levée.
      form.group.scale.setScalar(size(beat === 3 ? pop((t - 0.1) / 0.6) : 0));
      if (beat === 3) {
        rig.uniforms.uArmB.value = lerp(0.25, 1.05, ease(t / 0.5));
        rig.pivot.rotation.y = 0.1;
        expr = gaze(HAPPY, 1.2, 1.2);
        form.update(time);
      }
      held.sync();
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 10 · Qui déclenche un rendu ?
/**
 * Le videur à lunettes devant la porte du rendu. Une étape par invité:
 * signal() passe, (click) passe, async · markForCheck passe… setTimeout est refoulé.
 */
function triggers(): StageScript {
  const guests = [
    { text: 'signal()', color: '#4be3a0', ok: true, w: 3.1 },
    { text: '(click)', color: '#f637e3', ok: true, w: 3.1 },
    { text: 'async · markForCheck', color: '#6f8cff', ok: true, w: 4.6 },
    { text: 'setTimeout', color: '#ff4d6d', ok: false, w: 3.1 },
  ];
  let glow: T.MeshStandardMaterial;
  let pills: Sign[];
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      // La porte: cadre, battant lumineux, plaque « render ».
      const door = new THREE.Group();
      const frame = new THREE.MeshStandardMaterial({ color: 0x2b2838, roughness: 0.5 });
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 0.4), frame);
      left.position.set(-1.35, 2.6, 0);
      const right = left.clone();
      right.position.x = 1.35;
      const top = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 0.4), frame);
      top.position.y = 5.2;
      glow = new THREE.MeshStandardMaterial({ color: 0x3b1660, emissive: 0x8514f5, emissiveIntensity: 0.25 });
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5), glow);
      leaf.position.set(0, 2.5, -0.1);
      const plate = pill(THREE, 'render', '#f637e3', 1.6, 0.5);
      plate.position.set(0, 5.75, 0.25);
      door.add(left, right, top, leaf, plate);
      door.position.set(5.4, FLOOR_Y, -0.6);
      scene.add(door);
      // Le cordon de velours entre deux poteaux dorés.
      const rope = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 8, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe90464 }));
      rope.rotation.z = Math.PI;
      rope.position.set(-1.9, FLOOR_Y + 1.45, 0.8);
      scene.add(rope);
      for (const x of [-3.2, -0.6]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.1, 1.5, 12),
          new THREE.MeshStandardMaterial({ color: 0xd4a24a, metalness: 0.8, roughness: 0.3 }),
        );
        post.position.set(x, FLOOR_Y + 0.75, 0.8);
        scene.add(post);
      }
      pills = guests.map((g) => {
        const p = pill(THREE, g.text, g.color, g.w, 0.75);
        p.visible = false;
        scene.add(p);
        return p;
      });
      sunglasses(rig, 0x15121c);
      floorShadow(THREE, scene, 1.6).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 1.6, -0.2);
      rig.uniforms.uArmA.value = -0.2;
      rig.uniforms.uArmB.value = 0.15;
      rig.body.rotation.x = -0.04;
      let expr: Expression = gaze(STERN, -1.6, 0);
      let doorFlash = 0;
      pills.forEach((p, i) => {
        const g = guests[i];
        const active = beat === i + 1;
        p.visible = active && !(g.ok && t > 2.25);
        if (!active) return;
        // Arrivée depuis la gauche, attente devant le videur, puis entrée… ou refoulé.
        let x = lerp(-11, -4.4, ease(t / 1));
        let y = 0.6 + Math.sin(time * 3) * 0.08;
        let z = 1.5;
        p.rotation.z = 0;
        if (g.ok && t > 1.3) {
          const k = ease((t - 1.3) / 0.9);
          x = lerp(-4.4, 5.4, k);
          y = lerp(0.6, -0.4, k);
          z = lerp(1.5, -0.5, k);
          doorFlash = Math.sin(Math.PI * clamp01((t - 1.8) / 0.6));
        }
        if (!g.ok && t > 1.4) {
          const k = clamp01((t - 1.4) / 0.9);
          x = lerp(-4.4, -13, k * k);
          y = 0.6 + Math.sin(k * Math.PI) * 1.5;
          p.rotation.z = k * 4;
        }
        p.position.set(x, y, z);
        // Le videur regarde l'invité: oui de la tête et bras vers la porte… ou non, bras tendu.
        if (t > 0.8) {
          if (g.ok) {
            rig.body.rotation.x = -0.04 + Math.sin(clamp01((t - 0.8) / 0.6) * Math.PI * 2) * 0.12;
            rig.uniforms.uArmB.value = lerp(0.15, 1.1, ease((t - 0.9) / 0.4)) - ease((t - 1.9) / 0.4) * 0.95;
            rig.pivot.rotation.y = lerp(-0.2, 0.25, ease((t - 1.3) / 0.6));
            expr = gaze(HAPPY, lerp(-1.4, 1.4, ease((t - 1.3) / 0.6)), 0);
          } else {
            rig.pivot.rotation.y = -0.2 + Math.sin((t - 0.8) * 14) * 0.25 * (1 - clamp01((t - 1.8) / 0.6));
            rig.uniforms.uArmA.value = lerp(-0.2, 0.45, ease((t - 0.9) / 0.3));
            expr = gaze(STERN, -1.4, 0);
          }
        }
      });
      glow.emissiveIntensity = 0.25 + doorFlash * 1.6;
      look(rig, expr, false); // derrière les lunettes, pas besoin de cligner
    },
  };
}

// ---------------------------------------------------------------- 11 · Le fichier de config
/**
 * Le tableau « app.config.ts » avec la ligne provideZoneChangeDetection.
 * Étape 1: elle arrache la ligne, qui tombe; le tableau affiche « // rien à écrire »;
 * elle s'accoude, lunettes de soleil et cocktail.
 */
function config(): StageScript {
  let board: Sign;
  let line: Sign;
  let lineFall: Falling | undefined;
  let held: ReturnType<typeof hand>;
  let drink: T.Group;
  let shades: T.Group;
  let drawn = -1;
  const drawBoard = (alpha: number) => (ctx: CanvasRenderingContext2D, W: number, H: number) => {
    roundRect(ctx, 0, 0, W, H, 40);
    ctx.fillStyle = '#0b0a10';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2c2838';
    ctx.stroke();
    ctx.font = `500 44px ${MONO}`;
    ctx.fillStyle = '#a39fb3';
    ctx.fillText('app.config.ts', 50, 80);
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      ctx.font = `500 60px ${MONO}`;
      ctx.fillStyle = '#4be3a0';
      ctx.fillText('// rien à écrire', 50, H / 2 + 20);
      ctx.globalAlpha = 1;
    }
  };
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.2, 11);
      board = sign(THREE, { w: 8.2, h: 4.6, draw: drawBoard(0) });
      board.position.set(-4, 0.6, -0.6);
      scene.add(board);
      line = sign(THREE, {
        w: 7.8,
        h: 0.8,
        draw(ctx, W, H) {
          roundRect(ctx, 0, 0, W, H, 18);
          ctx.fillStyle = '#2a1b3a';
          ctx.fill();
          const fn = 'provideZoneChangeDetection';
          const args = '({ eventCoalescing: true })';
          fitFont(ctx, fn + args, 500, Math.round(H * 0.42), MONO, W - 52);
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#f637e3';
          ctx.fillText(fn, 26, H / 2);
          const w = ctx.measureText(fn).width;
          ctx.fillStyle = '#eeeaf7';
          ctx.fillText(args, 26 + w, H / 2);
        },
      });
      scene.add(line);
      held = hand(rig, 'B');
      drink = cocktail(THREE);
      held.holder.add(drink);
      shades = sunglasses(rig, 0xe90464);
      floorShadow(THREE, scene, 3.8).scale.set(0.9, 1, 1);
    },
    update(rig, time, dt, beat, t) {
      const done = beat >= 1;
      // Le tableau n'est redessiné que quand son contenu change.
      const alpha = done ? Math.round(clamp01((t - 0.9) / 0.6) * 10) / 10 : 0;
      if (alpha !== drawn) {
        drawn = alpha;
        board.redraw(drawBoard(alpha));
      }
      stand(rig, 3.8, -0.45);
      let expr: Expression = gaze(CURIOUS, -1.6, 0);
      rig.uniforms.uArmA.value = -0.1;
      if (!done) {
        lineFall = undefined;
        line.position.set(-4, 0.5, -0.5);
        line.rotation.set(0, 0, 0);
        rig.body.rotation.x = Math.sin(time * 1.2) * 0.02;
      } else {
        // Elle tire la ligne (bras qui se lève puis retombe); la ligne tombe en tournant.
        rig.uniforms.uArmA.value = 0.5 * Math.sin(Math.PI * clamp01(t / 0.5)) - 0.1;
        if (t > 0.25) {
          lineFall ??= { vx: 1.2, vy: 2.5, spin: -2.2, bottom: 0.3, resting: false };
          fall(line, lineFall, Math.min(dt, 0.05));
        }
        expr = t < 0.9 ? lerpExpression(FOCUSED, IDEA, ease(t / 0.4)) : CHILL;
        const chill = ease((t - 1.0) / 0.6);
        rig.pivot.rotation.y = lerp(-0.45, -0.25, chill);
        rig.pivot.rotation.z = lerp(0, 0.1, chill) + Math.sin(time * 0.6) * 0.03 * chill; // accoudée, détendue
        rig.body.rotation.x = -0.1 * chill;
        rig.uniforms.uArmA.value = lerp(rig.uniforms.uArmA.value, -0.5, chill); // main derrière la tête
        rig.uniforms.uArmB.value = lerp(0.1, 0.6 + Math.max(0, Math.sin(time * 1.3)) * 0.25, chill);
      }
      const chill = done ? pop((t - 1.0) / 0.6) : 0;
      drink.scale.setScalar(size(chill));
      shades.scale.setScalar(size(chill));
      held.sync();
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- accessoires partagés
/** Cocktail (coupe, boisson rose, rondelle d'orange, paille, ombrelle), en unités du monde, pied à l'origine. */
export function cocktail(THREE: ThreeModule): T.Group {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    roughness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const add = (geo: T.BufferGeometry, m: T.Material, x: number, y: number, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, 0);
    mesh.rotation.z = rz;
    g.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20), glass, 0, -0.12);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), glass, 0, 0.04);
  add(new THREE.CylinderGeometry(0.33, 0.03, 0.31, 24, 1, true), glass, 0, 0.36);
  add(
    new THREE.CylinderGeometry(0.29, 0.035, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: 0xff5fa2, emissive: 0xe90464, emissiveIntensity: 0.25 }),
    0,
    0.33,
  );
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.025, 16), new THREE.MeshStandardMaterial({ color: 0xffa53b }), 0.3, 0.5).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 6), new THREE.MeshStandardMaterial({ color: 0xe90464 }), -0.12, 0.6, 0.35);
  add(new THREE.ConeGeometry(0.2, 0.11, 12), new THREE.MeshStandardMaterial({ color: 0x8514f5 }), 0.14, 0.78, -0.3);
  return g;
}

/** Lunettes de soleil posées sur les yeux (enfant du maillage, unités du modèle). */
export function sunglasses(rig: StageRig, frameColor: number): T.Group {
  const { THREE } = rig;
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.35 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.08, metalness: 0.6 });
  rig.eyes.forEach((eye, i) => {
    const side = i === 0 ? -1 : 1;
    const l = new THREE.Group();
    l.position.set(eye.x, eye.y + 0.2, rig.at(0, 0, 52.6).z);
    l.rotation.y = side * 0.58;
    // Verres larges (forme « aviateur ») et un reflet blanc en biais: on lit tout de suite « lunettes de soleil ».
    const rim = new THREE.Mesh(new THREE.TorusGeometry(8.6, 1.2, 12, 40), frame);
    rim.scale.set(1.15, 0.8, 1);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(8.4, 36), lens);
    glass.scale.set(1.15, 0.8, 1);
    const glint = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 9),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, toneMapped: false }),
    );
    glint.position.set(-2.5, 1, 0.3);
    glint.rotation.z = -0.6;
    l.add(rim, glass, glint);
    g.add(l);
  });
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.9, 10, 20, Math.PI), frame);
  bridge.position.set((rig.eyes[0].x + rig.eyes[1].x) / 2, 64.5, rig.at(0, 0, 56.4).z);
  g.add(bridge);
  rig.mesh.add(g);
  return g;
}

// ---------------------------------------------------------------- accessoires: écran, marteau, étoiles
interface Monitor {
  group: T.Group;
  /** Hauteur du centre de l'écran au-dessus du sol (pour le poser). */
  lift: number;
  /** Affiche une valeur; « gelé »: écran bleu glacé, givre dans les coins, valeur figée. */
  show(text: string, frozen: boolean): void;
}

function monitor(THREE: ThreeModule, w = 2.4, h = 1.6): Monitor {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2838, roughness: 0.5 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, h + 0.25, 0.2), dark);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.15), dark);
  neck.position.y = -h / 2 - 0.45;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.5), dark);
  foot.position.y = -h / 2 - 0.8;
  const screen = sign(THREE, { w, h, draw: () => undefined });
  screen.position.z = 0.11;
  group.add(frame, neck, foot, screen);
  let shown = '';
  return {
    group,
    lift: h / 2 + 0.84,
    show(text, frozen) {
      const key = `${text}|${frozen}`;
      if (key === shown) return;
      shown = key;
      screen.redraw((ctx, W, H) => {
        ctx.fillStyle = frozen ? '#bfe6ff' : '#0b0a10';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = frozen ? '#4a7fb5' : '#4be3a0';
        ctx.font = `700 ${Math.round(H * 0.62)}px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, W / 2, H / 2 + 6);
        if (frozen) {
          // Du givre qui part des coins.
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 6;
          for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + Math.cos(a) * H * 0.34, cy + Math.sin(a) * H * 0.34);
              ctx.stroke();
            }
          }
        }
      });
    },
  };
}

/** Un marteau en unités du monde, manche le long de +y depuis la main, tête en haut. */
function hammerProp(THREE: ThreeModule): T.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 }));
  handle.position.y = 0.45;
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 4, 12), new THREE.MeshStandardMaterial({ color: 0xe90464, roughness: 0.7 }));
  grip.position.y = 0.05;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.26), new THREE.MeshStandardMaterial({ color: 0xc3c7d1, metalness: 0.85, roughness: 0.28 }));
  head.position.y = 1.08;
  g.add(handle, grip, head);
  return g;
}

/** Des étoiles qui tournent autour de la tête (étourdie). */
function dizzyStars(THREE: ThreeModule, parent: T.Object3D, count = 5): { update(time: number, on: number): void } {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd54a, emissive: 0xffb000, emissiveIntensity: 0.8 });
  const stars = Array.from({ length: count }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), mat);
    parent.add(s);
    return s;
  });
  return {
    update(time, on) {
      stars.forEach((s, i) => {
        const a = time * 3 + (i / count) * Math.PI * 2;
        s.position.set(Math.cos(a) * 1.9, 6 + Math.sin(a * 2) * 0.12, Math.sin(a) * 1.2);
        s.rotation.set(time * 2, time * 3, 0);
        s.scale.setScalar(size(on));
      });
    },
  };
}

// ---------------------------------------------------------------- 13 · Le bouvier qui aboie devant la bonne porte
/**
 * Une rangée de portes (la maison).
 * 0. zone.js: à chaque bruit, elle fait le tour de toute la maison, porte après porte, épuisée.
 * 1. Signaux: le bouvier aboie devant LA bonne porte; elle y va directement, détendue.
 */
function watchdog(): StageScript {
  const doorsX = [-6.4, -3.2, 0, 3.2, 6.4];
  const TARGET = 3;
  const SCALE = 0.6;
  let leaves: T.Group[];
  let glows: T.MeshStandardMaterial[];
  let dog: T.Group;
  let ears: T.Mesh[];
  let rings: T.Mesh[];
  let sweat: ReturnType<typeof sweatDrops>;
  let shadow: T.Mesh;
  let lastX = doorsX[0];
  let fromX = NaN;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.4, 11.5);
      const dark = new THREE.MeshStandardMaterial({ color: 0x2b2838, roughness: 0.5 });
      leaves = [];
      glows = [];
      for (const x of doorsX) {
        const door = new THREE.Group();
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4, 0.3), dark);
        left.position.set(-1.12, 2, 0);
        const right = left.clone();
        right.position.x = 1.12;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.22, 0.3), dark);
        top.position.y = 4.05;
        const glow = new THREE.MeshStandardMaterial({ color: 0x3b1660, emissive: 0x8514f5, emissiveIntensity: 0.15, roughness: 0.6 });
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(2, 3.9, 0.08), glow);
        leaf.position.set(1, 1.95, 0);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd4a24a, metalness: 0.8 }));
        knob.position.set(1.75, 1.9, 0.08);
        const hinge = new THREE.Group(); // le battant tourne autour de son côté gauche
        hinge.position.set(-1, 0, 0);
        hinge.add(leaf, knob);
        door.add(left, right, top, hinge);
        door.position.set(x, FLOOR_Y, -1.6);
        scene.add(door);
        leaves.push(hinge);
        glows.push(glow);
      }
      // Le bouvier, devant la bonne porte (tête seule, comme s'il était couché).
      const head = buildDogHead(THREE);
      dog = head.head;
      ears = head.ears;
      dog.scale.setScalar(0.001);
      dog.position.set(doorsX[TARGET] + 1.9, FLOOR_Y + 1.05, 1.2);
      dog.rotation.y = -0.6;
      scene.add(dog);
      // Une lumière chaude sur le chien: son poil gris charbon reste lisible sur fond sombre.
      const spot = new THREE.PointLight(0xffe2b0, 14, 6);
      spot.position.set(dog.position.x + 0.5, dog.position.y + 1.5, 3);
      scene.add(spot);
      rings = [0, 1, 2].map(() => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.4, 0.04, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0 }),
        );
        ring.position.set(dog.position.x - 1.1, dog.position.y + 0.1, 1.8);
        ring.rotation.y = -0.5;
        scene.add(ring);
        return ring;
      });
      sweat = sweatDrops(THREE, rig.pivot);
      shadow = floorShadow(THREE, scene, 0);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, lastX, 0);
      rig.pivot.position.z = 0.9;
      rig.pivot.scale.setScalar(SCALE);
      let expr: Expression = NEUTRAL_FACE;
      leaves.forEach((l) => (l.rotation.y = 0));
      glows.forEach((g) => (g.emissiveIntensity = 0.15));
      if (beat === 0) {
        fromX = NaN;
        // Le tour de la maison: porte après porte, aller-retour, sans fin.
        const per = 1.3;
        const seg = Math.floor(t / per);
        const frac = t / per - seg;
        const idx = (n: number) => 4 - Math.abs(4 - (n % 8));
        const a = idx(seg);
        const b = idx(seg + 1);
        const k = clamp01(frac / 0.55);
        rig.pivot.position.x = lerp(doorsX[a], doorsX[b], ease(k));
        rig.pivot.position.y += walkCycle(rig, t, frac < 0.55 ? Math.sin(Math.PI * k) : 0);
        rig.pivot.rotation.y = frac < 0.55 ? (b > a ? 0.5 : -0.5) : 0;
        if (frac >= 0.55) {
          // Elle ouvre la porte, jette un œil, referme.
          const p = (frac - 0.55) / 0.45;
          leaves[b].rotation.y = -Math.sin(Math.PI * p) * 1.2;
          rig.body.rotation.x = Math.sin(Math.PI * p) * 0.12;
          rig.uniforms.uArmB.value = 0.6 * Math.sin(Math.PI * p);
        }
        const tired = clamp01(t / 6);
        expr = lerpExpression(FOCUSED, lerpExpression(TIRED, STRAIN, 0.4), tired);
        sweat.update(t > 2 ? (t % 1.3) : -1, t > 2 ? 1 : 0, time);
        dog.scale.setScalar(0.001);
        rings.forEach((r) => ((r.material as T.MeshBasicMaterial).opacity = 0));
      } else {
        // Le chien aboie devant la bonne porte; elle y va directement.
        if (Number.isNaN(fromX)) fromX = lastX;
        const target = doorsX[TARGET] - 1.4;
        walkTo(rig, t, 0.6, 1.9, fromX, target);
        rig.pivot.rotation.y = t < 1.9 ? Math.sign(target - fromX) * 0.4 : 0.15;
        dog.scale.setScalar(size(0.48 * pop(t / 0.5)));
        ears.forEach((e) => (e.rotation.x = 0.2 + Math.sin(time * 9 + (e.userData['side'] as number)) * 0.15));
        const bark = (time * 1.6) % 1;
        dog.rotation.x = -0.15 * Math.max(0, Math.sin(bark * Math.PI * 2));
        rings.forEach((r, i) => {
          const p = (bark + i / 3) % 1;
          r.scale.setScalar(0.4 + p * 2.2);
          (r.material as T.MeshBasicMaterial).opacity = (1 - p) * 0.8;
        });
        glows[TARGET].emissiveIntensity = 0.5 + 0.6 * Math.max(0, Math.sin(time * 6));
        if (t > 1.9) {
          leaves[TARGET].rotation.y = -ease((t - 1.9) / 0.5) * 1.1;
          rig.uniforms.uArmB.value = lerp(0.1, 0.7, ease((t - 1.9) / 0.4));
        }
        expr = t < 1.9 ? gaze(HAPPY, 1.4, -0.4) : HAPPY;
        sweat.update(-1, 0, time);
      }
      lastX = rig.pivot.position.x;
      shadow.position.set(rig.pivot.position.x, FLOOR_Y - 0.02, rig.pivot.position.z);
      shadow.scale.set(SCALE, 1, SCALE);
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 15 · Une ligne
/**
 * Le tableau counter.ts et un écran qui affiche le compteur.
 * 0. `count = 0` + setTimeout: le minuteur tourne, mais l'écran reste gelé sur 0.
 * 1. Elle tape sur la ligne au marteau: `count = signal(0)`, l'écran dégèle et compte.
 */
function oneLine(): StageScript {
  let board: Sign;
  let screen: Monitor;
  let clockHand: T.Mesh;
  let held: ReturnType<typeof hand>;
  let marks: ReturnType<typeof questionMarks>;
  let fixedShown = -1;
  const STRIKE = 0.75;
  const before = ['count = 0;', 'setTimeout(() => this.count++, 500);'];
  const after = ['count = signal(0);', 'setTimeout(() => this.count.update(c => c + 1), 500);'];
  const drawBoard = (lines: string[], hot: boolean) => (ctx: CanvasRenderingContext2D, W: number, H: number) => {
    roundRect(ctx, 0, 0, W, H, 36);
    ctx.fillStyle = '#0b0a10';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = hot ? '#4be3a0' : '#2c2838';
    ctx.stroke();
    ctx.font = `500 40px ${MONO}`;
    ctx.fillStyle = '#a39fb3';
    ctx.fillText('counter.ts', 44, 74);
    lines.forEach((l, i) => {
      fitFont(ctx, l, 500, 52, MONO, W - 88);
      ctx.fillStyle = hot ? (i === 0 ? '#4be3a0' : '#eeeaf7') : '#eeeaf7';
      ctx.fillText(l, 44, 170 + i * 90);
    });
  };
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.3, 11);
      board = sign(THREE, { w: 8, h: 3.2, draw: drawBoard(before, false) });
      board.position.set(-3.7, 1.4, -0.6);
      scene.add(board);
      screen = monitor(THREE, 2.2, 1.5);
      screen.group.position.set(-5.4, FLOOR_Y + screen.lift, 0);
      scene.add(screen.group);
      // Le minuteur (setTimeout): un cadran dont l'aiguille tourne.
      const clock = new THREE.Group();
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0xf7f2fb }));
      face.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 32), new THREE.MeshStandardMaterial({ color: 0xff4d6d }));
      clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), new THREE.MeshStandardMaterial({ color: 0x2b2838 }));
      clockHand.geometry.translate(0, 0.18, 0);
      clockHand.position.z = 0.09;
      clock.add(face, rim, clockHand);
      clock.position.set(-2.4, FLOOR_Y + 1.1, 0.4);
      scene.add(clock);
      held = hand(rig, 'A');
      const hammer = hammerProp(THREE);
      hammer.rotation.z = 0.98; // dans le prolongement du bras levé
      held.holder.add(hammer);
      marks = questionMarks(THREE, scene, 3.4);
      floorShadow(THREE, scene, 3.6).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 3.6, -0.4);
      clockHand.rotation.z = -((time % 0.5) / 0.5) * Math.PI * 2;
      let expr: Expression = gaze(CURIOUS, -1.6, -0.6);
      if (beat === 0) {
        // L'écran reste gelé à 0: elle tape du pied, perplexe.
        screen.show('0', true);
        if (fixedShown !== 0) {
          fixedShown = 0;
          board.redraw(drawBoard(before, false));
        }
        rig.uniforms.uLegs.value.set(0, Math.max(0, Math.sin(time * 9)) * 0.25);
        rig.uniforms.uArmA.value = -0.05;
        marks.update(t - 1.2, 0);
      } else {
        // On arme (bras en l'air), on frappe la ligne, le code change, l'écran se remet à compter.
        marks.update(-1, 1);
        if (t < STRIKE - 0.15) rig.uniforms.uArmA.value = lerp(-0.05, -1.25, ease(t / (STRIKE - 0.15)));
        else if (t < STRIKE) rig.uniforms.uArmA.value = lerp(-1.25, -0.25, ((t - STRIKE + 0.15) / 0.15) ** 2);
        else rig.uniforms.uArmA.value = -0.25 - Math.sin(Math.PI * clamp01((t - STRIKE) / 0.3)) * 0.15;
        const hit = t >= STRIKE;
        const since = t - STRIKE;
        if (hit && fixedShown !== 1) {
          fixedShown = 1;
          board.redraw(drawBoard(after, true));
        }
        board.scale.setScalar(hit && since < 0.3 ? 1 + 0.03 * Math.exp(-since * 10) * Math.cos(since * 40) : 1);
        screen.show(hit ? String(1 + Math.floor(since / 0.5)) : '0', !hit);
        expr = hit ? (since < 0.5 ? lerpExpression(HAPPY, BONK, Math.exp(-since * 5)) : gaze(HAPPY, -1.4, -0.6)) : gaze(FOCUSED, -1.6, 0);
      }
      held.sync(false);
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 16 · Les pièges
/**
 * Un piège par étape:
 * 1. Muter un objet dans un signal: la boîte change, mais la cloche ne sonne pas.
 * 2. Un effect qui écrit un signal: elle se court après en rond, étourdie.
 * 3. Un champ modifié en async: le +1 rebondit sur l'écran gelé; elle toque à la vitre.
 * 4. Une lib qui comptait sur zone.js: elle décolle l'étiquette zone.js, la caisse s'effondre.
 */
function traps(): StageScript {
  let bubble: T.Group;
  let box: T.Mesh;
  let boxMat: T.MeshStandardMaterial;
  let loop: T.Mesh;
  let stars: ReturnType<typeof dizzyStars>;
  let screen: Monitor;
  let plus: Sign;
  let crate: { planks: T.Mesh[]; label: Sign; sticker: Sign };
  let falls: Falling[] | undefined;
  let stickerFall: Falling | undefined;
  let marks: ReturnType<typeof questionMarks>;
  const LEFT = -3.6;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      // 1. Bulle de signal (verre vert), boîte « { } » dedans, cloche au-dessus.
      bubble = new THREE.Group();
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.8, 24), new THREE.MeshStandardMaterial({ color: 0x2b2838 }));
      pedestal.position.y = 0.4;
      const glass = new THREE.Mesh(
        new THREE.SphereGeometry(1.25, 32, 24),
        new THREE.MeshStandardMaterial({ color: 0x4be3a0, emissive: 0x1f7a52, emissiveIntensity: 0.3, transparent: true, opacity: 0.22, depthWrite: false }),
      );
      glass.position.y = 2.05;
      boxMat = new THREE.MeshStandardMaterial({ color: 0x6f8cff, roughness: 0.4 });
      box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), boxMat);
      box.position.y = 2.05;
      const braces = pill(THREE, '{ }', '#ffffff', 0.8, 0.5);
      braces.position.set(0, 0, 0.46);
      box.add(braces);
      const bell = new THREE.Group();
      const gold = new THREE.MeshStandardMaterial({ color: 0xd4a24a, metalness: 0.8, roughness: 0.3 });
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.45, 0.6, 24, 1, true), gold);
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), gold);
      clapper.position.y = -0.32;
      bell.add(cup, clapper);
      bell.position.y = 3.75;
      bubble.add(pedestal, glass, box, bell);
      bubble.position.set(LEFT, FLOOR_Y, 0);
      scene.add(bubble);

      // 2. La boucle: un anneau-flèche au sol, et des étoiles autour de la tête.
      loop = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.09, 10, 64, Math.PI * 1.75),
        new THREE.MeshStandardMaterial({ color: 0x4be3a0, emissive: 0x1f7a52, emissiveIntensity: 0.5 }),
      );
      loop.rotation.x = -Math.PI / 2;
      loop.position.set(0, FLOOR_Y + 0.05, 0);
      scene.add(loop);
      stars = dizzyStars(THREE, rig.pivot);

      // 3. Écran gelé et « +1 » qui rebondit dessus.
      screen = monitor(THREE, 2.4, 1.6);
      screen.group.position.set(LEFT, FLOOR_Y + screen.lift, 0);
      scene.add(screen.group);
      plus = pill(THREE, '+1', '#ff4d6d', 1, 0.6);
      scene.add(plus);

      // 4. La vieille caisse « old-lib » en six planches, avec l'étiquette zone.js.
      const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.8 });
      const W = 2.6;
      const H = 2.2;
      const D = 1.8;
      const planks = [
        { s: [W, H, 0.1], p: [0, H / 2, D / 2] },
        { s: [W, H, 0.1], p: [0, H / 2, -D / 2] },
        { s: [0.1, H, D], p: [-W / 2, H / 2, 0] },
        { s: [0.1, H, D], p: [W / 2, H / 2, 0] },
        { s: [W, 0.1, D], p: [0, H, 0] },
        { s: [W, 0.1, D], p: [0, 0.05, 0] },
      ].map(({ s, p }) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), wood);
        m.userData['home'] = new THREE.Vector3(LEFT + p[0], FLOOR_Y + p[1], p[2]);
        scene.add(m);
        return m;
      });
      const label = sign(THREE, {
        w: 2,
        h: 0.8,
        draw(ctx, w, h) {
          ctx.fillStyle = '#f7f2e6';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#5b5670';
          ctx.font = `700 ${Math.round(h * 0.5)}px ${MONO}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('old-lib', w / 2, h / 2);
        },
      });
      planks[0].add(label);
      label.position.z = 0.06;
      const sticker = pill(THREE, 'zone.js', '#6f8cff', 1.7, 0.55);
      scene.add(sticker);
      crate = { planks, label, sticker };
      marks = questionMarks(THREE, scene, 2.4);
      floorShadow(THREE, scene, 2.4).scale.set(0.9, 1, 1);
    },
    update(rig, time, dt, beat, t) {
      stand(rig, 2.4, -0.35);
      const step = Math.min(dt, 0.05);
      let expr: Expression = gaze(CURIOUS, -1.6, 0);
      const show = (k: number) => size(pop(k));

      // 1. La bulle.
      bubble.visible = beat === 1;
      if (beat === 1) {
        bubble.scale.setScalar(show(t / 0.5));
        const poke = Math.sin(Math.PI * clamp01((t - 0.9) / 0.6));
        rig.uniforms.uArmA.value = 0.35 * poke - 0.05; // elle tend la main vers la bulle
        const mutated = t > 1.25;
        boxMat.color.setHex(mutated ? 0xf637e3 : 0x6f8cff);
        box.rotation.y = mutated ? Math.sin((t - 1.25) * 10) * 0.25 * Math.exp(-(t - 1.25) * 3) : 0;
        marks.update(t - 1.9, 0);
        if (t > 1.9) expr = gaze(CURIOUS, -1.4, 1);
      }

      // 2. Elle se court après en rond.
      loop.visible = beat === 2;
      if (beat === 2) {
        const spin = time * 5;
        rig.pivot.position.x = Math.cos(spin) * 0.9;
        rig.pivot.position.z = Math.sin(spin) * 0.5;
        rig.pivot.rotation.y = -spin;
        rig.pivot.position.y += walkCycle(rig, time, 1);
        loop.rotation.z = -time * 3;
        loop.scale.setScalar(show(t / 0.5));
        expr = SQUEEZED;
      }
      stars.update(time, beat === 2 ? clamp01(t / 0.5) : 0);

      // 3. Le +1 rebondit sur l'écran gelé; elle toque à la vitre.
      screen.group.visible = beat === 3;
      plus.visible = beat === 3;
      if (beat === 3) {
        screen.show('0', true);
        screen.group.scale.setScalar(show(t / 0.5));
        const cycle = (t % 1.6) / 1.6;
        const x = lerp(LEFT + 3, LEFT + 0.9, Math.min(cycle * 2, 1));
        const bounce = cycle > 0.5 ? (cycle - 0.5) * 2 : 0;
        plus.position.set(x + bounce * 1.5, FLOOR_Y + screen.lift + 1.4 - bounce * bounce * 2.5 + Math.sin(Math.PI * Math.min(cycle * 2, 1)) * 0.6, 0.6);
        plus.rotation.z = bounce * 3;
        rig.uniforms.uArmA.value = 0.15 + Math.max(0, Math.sin(time * 10)) * 0.2 * (t > 1 ? 1 : 0); // toc toc
        expr = gaze(CURIOUS, -1.6, 0);
      }

      // 4. L'étiquette arrachée, la caisse qui s'effondre.
      const crateOn = beat === 4;
      crate.planks.forEach((m) => (m.visible = crateOn));
      crate.sticker.visible = crateOn;
      if (crateOn) {
        if (t < 1.4) {
          falls = undefined;
          crate.planks.forEach((m) => {
            m.position.copy(m.userData['home'] as T.Vector3);
            m.rotation.set(0, 0, 0);
          });
        } else {
          falls ??= crate.planks.map((_, i) => ({
            vx: (i % 2 ? 1 : -1) * (0.8 + i * 0.25),
            vy: 1 + i * 0.3,
            spin: (i % 2 ? -1 : 1) * (2 + i),
            bottom: 0.08,
            resting: false,
          }));
          crate.planks.forEach((m, i) => fall(m, falls![i], step));
        }
        // L'étiquette: collée, puis arrachée (elle part vers la mascotte) et tombe.
        if (t < 0.9) {
          stickerFall = undefined;
          crate.sticker.position.set(LEFT + 0.7, FLOOR_Y + 2.0, 0.95);
          crate.sticker.rotation.set(0, 0, 0.2);
        } else {
          stickerFall ??= { vx: 3, vy: 3, spin: -5, bottom: 0.2, resting: false };
          fall(crate.sticker, stickerFall, step);
        }
        rig.uniforms.uArmA.value = 0.4 * Math.sin(Math.PI * clamp01((t - 0.5) / 0.6)) - 0.05;
        expr = t < 1.4 ? gaze(FOCUSED, -1.6, 0) : t < 2.2 ? lerpExpression(BONK, IDEA, ease((t - 1.4) / 0.8)) : gaze(IDEA, -1.4, -0.6);
      }
      if (beat !== 1) marks.update(-1, 1);
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 18 · resource / httpResource (à côté du code)
/**
 * Un tuyau « httpResource » qui livre des colis de chiens dans le panier de la mascotte.
 * 0. Chargement (roue qui tourne, elle tape du pied), puis les colis tombent dans le panier.
 * 1. Le signal `coat` passe de « noir » à « fauve »: le colis en route disparaît (requête annulée),
 *    les nouveaux arrivent dans la nouvelle couleur.
 */
function fetchStage(): StageScript {
  let held: ReturnType<typeof hand>;
  let basket: T.Group;
  let packages: { m: T.Mesh; mat: T.MeshStandardMaterial }[];
  let spinner: T.Mesh;
  let dial: Sign;
  let poof: T.Mesh;
  let mouth = { x: 0, y: 0, z: 0 };
  let catchY = 0;
  let dialShown = '';
  const ARM = 1.15;
  const LOOP = 4.6;
  const COATS: Record<string, number> = { noir: 0x3a3835, fauve: 0xc98a4b };
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.3, 11);
      // Le panier dans la main baissée, levée.
      held = hand(rig, 'B');
      basket = new THREE.Group();
      const wicker = new THREE.MeshStandardMaterial({ color: 0xb07a3c, roughness: 0.9, side: THREE.DoubleSide });
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.5, 24, 1, true), wicker);
      bowl.position.y = 0.55;
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), wicker);
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.y = 0.31;
      basket.add(bowl, bottom);
      held.holder.add(basket);
      // Pose de référence: où est le panier quand le bras est levé? Le tuyau est juste au-dessus.
      stand(rig, 3.4, -0.1);
      rig.uniforms.uArmB.value = ARM;
      held.sync();
      scene.updateMatrixWorld(true);
      const at = basket.getWorldPosition(new THREE.Vector3());
      catchY = at.y + 0.45;
      mouth = { x: at.x, y: at.y + 2.4, z: at.z };
      const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6f8cff, metalness: 0.4, roughness: 0.35 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4, 24), pipeMat);
      pipe.position.set(mouth.x, mouth.y + 2, mouth.z - 0.2);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 28), pipeMat);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(mouth.x, mouth.y, mouth.z - 0.2);
      scene.add(pipe, lip);
      const label = pill(THREE, 'httpResource', '#6f8cff', 2.8, 0.6);
      label.position.set(mouth.x - 2, mouth.y + 1.1, mouth.z + 0.3);
      scene.add(label);
      // Le signal `coat`: une petite molette verte avec sa valeur.
      dial = pill(THREE, 'coat: noir', '#4be3a0', 2.6, 0.6);
      dial.position.set(mouth.x - 2, mouth.y + 1.9, mouth.z + 0.3);
      scene.add(dial);
      // La roue de chargement (isLoading).
      spinner = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.06, 8, 32, Math.PI * 1.4),
        new THREE.MeshStandardMaterial({ color: 0x4be3a0, emissive: 0x1f7a52, emissiveIntensity: 0.6 }),
      );
      spinner.position.set(mouth.x, mouth.y - 0.9, mouth.z + 0.6);
      scene.add(spinner);
      // Trois colis avec une patte imprimée.
      const paw = (ctx: CanvasRenderingContext2D, W: number, H: number) => {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(W / 2, H * 0.62, W * 0.2, H * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const [dx, dy] of [[-0.22, -0.02], [-0.08, -0.14], [0.08, -0.14], [0.22, -0.02]]) {
          ctx.beginPath();
          ctx.ellipse(W * (0.5 + dx), H * (0.38 + dy), W * 0.07, H * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      packages = [0, 1, 2].map(() => {
        const mat = new THREE.MeshStandardMaterial({ color: COATS['noir'], roughness: 0.6 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.45), mat);
        const print = sign(THREE, { w: 0.4, h: 0.32, draw: paw });
        print.position.z = 0.23;
        m.add(print);
        m.visible = false;
        scene.add(m);
        return { m, mat };
      });
      poof = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.45), new THREE.MeshStandardMaterial({ color: COATS['noir'] }));
      poof.visible = false;
      scene.add(poof);
      floorShadow(THREE, scene, 3.4).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 3.4, -0.1);
      rig.uniforms.uArmB.value = ARM + Math.sin(time * 1.3) * 0.02;
      const coat = beat >= 1 ? 'fauve' : 'noir';
      const label = `coat: ${coat}`;
      if (label !== dialShown) {
        dialShown = label;
        dial.redraw((ctx, W, H) => {
          roundRect(ctx, 6, 6, W - 12, H - 12, (H - 12) / 2);
          ctx.fillStyle = '#17151f';
          ctx.fill();
          ctx.lineWidth = 10;
          ctx.strokeStyle = '#4be3a0';
          ctx.stroke();
          ctx.fillStyle = '#4be3a0';
          fitFont(ctx, label, 600, Math.round(H * 0.46), MONO, W - H);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, W / 2, H / 2 + 2);
        });
      }
      // Changement de signal: la molette tressaute, le colis en route part en fumée.
      const switching = beat >= 1 && t < 0.9;
      dial.scale.setScalar(switching ? 1 + 0.15 * Math.sin(Math.PI * clamp01(t / 0.4)) : 1);
      poof.visible = switching;
      if (switching) {
        const k = clamp01(t / 0.6);
        poof.position.set(mouth.x, lerp(mouth.y, catchY + 0.8, 0.3), mouth.z + 0.3);
        poof.rotation.set(k * 4, k * 6, 0);
        poof.scale.setScalar(size(1 - k));
      }
      // Boucle de livraison: chargement, puis trois colis qui tombent dans le panier.
      const lt = beat >= 1 ? Math.max(t - 0.9, 0) % LOOP : t % LOOP;
      const loading = lt < 1.3 && !switching;
      spinner.visible = loading;
      spinner.rotation.z = -time * 6;
      let expr: Expression = gaze(FOCUSED, 0.6, 1.2);
      if (loading) {
        rig.uniforms.uLegs.value.set(0, Math.max(0, Math.sin(time * 9)) * 0.22); // elle tape du pied
        expr = gaze(CURIOUS, 0.6, 1.4);
      }
      packages.forEach((p, i) => {
        p.mat.color.setHex(COATS[coat]);
        const start = 1.3 + i * 0.45;
        const k = (lt - start) / 0.55;
        p.m.visible = !switching && k >= 0 && lt < LOOP - 0.3;
        if (!p.m.visible) return;
        const land = catchY + i * 0.18;
        p.m.position.set(mouth.x + (i - 1) * 0.12, k < 1 ? lerp(mouth.y, land, k * k) : land, mouth.z + 0.15);
        p.m.rotation.set(0, (i - 1) * 0.4, k < 1 ? (1 - k) * 0.6 : 0);
      });
      if (lt > 1.3 + 0.45 * 2 + 0.55 && lt < LOOP - 0.3) expr = HAPPY;
      held.sync();
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 20 · Signal Forms (à côté du code)
/**
 * La mascotte, formulaire à la main, et un chien sur une balance.
 * 0. 12 kg: trop léger (min 20), affichage rouge, elle fronce les sourcils.
 * 1. Le chien grandit: 35 kg, affichage vert, ✓, elle est ravie.
 */
function formStage(): StageScript {
  let held: ReturnType<typeof hand>;
  let clipboard: Prop;
  let display: Sign;
  let dog: T.Group;
  let badge: Sign;
  let shown = -1;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.3, 11);
      held = hand(rig, 'B');
      clipboard = chapterProp(THREE, 'clipboard');
      held.holder.add(clipboard.group);
      // La balance: plateau, pied, cadran.
      const scale = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: 0xc3c7d1, metalness: 0.7, roughness: 0.3 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(2, 0.35, 1.4), new THREE.MeshStandardMaterial({ color: 0x2b2838 }));
      base.position.y = 0.18;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 32), metal);
      plate.position.y = 0.42;
      display = sign(THREE, { w: 1.6, h: 0.6, draw: () => undefined });
      display.position.set(0, 0.2, 0.72);
      display.scale.setScalar(1.15);
      scale.add(base, plate, display);
      scale.position.set(6.3, FLOOR_Y, 0.6);
      scene.add(scale);
      dog = buildDogHead(THREE).head;
      dog.position.set(6.3, FLOOR_Y + 1.1, -0.3);
      dog.rotation.y = -0.3;
      scene.add(dog);
      const light = new THREE.PointLight(0xffe2b0, 10, 6);
      light.position.set(6.3, FLOOR_Y + 3, 3);
      scene.add(light);
      badge = sign(THREE, { w: 1.3, h: 1.3, draw: () => undefined });
      badge.position.set(6.3, FLOOR_Y + 3.4, 0.8);
      scene.add(badge);
      floorShadow(THREE, scene, 3.4).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 3.4, 0.35);
      const ok = beat >= 1;
      rig.uniforms.uArmB.value = 0.95 + Math.sin(time * 1.4) * 0.03;
      if (shown !== beat) {
        shown = beat;
        display.redraw((ctx, W, H) => {
          roundRect(ctx, 0, 0, W, H, 18);
          ctx.fillStyle = '#0b0a10';
          ctx.fill();
          ctx.fillStyle = ok ? '#4be3a0' : '#ff4d6d';
          ctx.font = `700 ${Math.round(H * 0.62)}px ${MONO}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ok ? '35 kg' : '12 kg', W / 2, H / 2 + 3);
        });
        badge.redraw((ctx, W, H) => {
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, W / 2 - 8, 0, Math.PI * 2);
          ctx.fillStyle = ok ? '#1fa86b' : '#d92b4b';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 16;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (ok) {
            ctx.moveTo(W * 0.28, H * 0.52);
            ctx.lineTo(W * 0.44, H * 0.68);
            ctx.lineTo(W * 0.74, H * 0.34);
          } else {
            ctx.moveTo(W * 0.32, H * 0.32);
            ctx.lineTo(W * 0.68, H * 0.68);
            ctx.moveTo(W * 0.68, H * 0.32);
            ctx.lineTo(W * 0.32, H * 0.68);
          }
          ctx.stroke();
        });
      }
      // Le chiot grandit jusqu'à 35 kg.
      const grow = ok ? pop(t / 0.7) : 0;
      dog.scale.setScalar(lerp(0.22, 0.34, grow));
      dog.position.y = FLOOR_Y + lerp(0.95, 1.25, grow);
      badge.scale.setScalar(size(pop((ok ? t - 0.6 : t - 0.3) / 0.5)));
      let expr: Expression;
      if (ok) {
        const hop = t > 0.7 && t < 1.2 ? Math.sin(((t - 0.7) / 0.5) * Math.PI) * 0.3 : 0;
        rig.pivot.position.y += hop;
        expr = gaze(HAPPY, 1.4, -0.4);
      } else {
        rig.body.rotation.x = 0.05;
        expr = gaze(STERN, 1.5, -0.6);
      }
      clipboard.update(ok ? time : 0.5);
      held.sync();
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 22 · Trois réflexes (l'escalier)
/**
 * Un escalier de 17 à 22.
 * 1. Une version à la fois: elle monte marche par marche.
 * 2. OnPush, puis signaux: deux badges apparaissent dans cet ordre.
 * 3. Hybride, puis sans zone.js: elle pousse la caisse zone.js qui dévale l'escalier.
 */
function stairs(): StageScript {
  const STEP_W = 1.7;
  const STEP_H = 0.55;
  const X0 = -7.2;
  const SCALE = 0.5;
  const versions = ['17', '18', '19', '20', '21', '22'];
  let badges: Sign[];
  let crate: T.Group;
  let crateFall: Falling | undefined;
  let shadow: T.Mesh;
  const stepTop = (i: number) => FLOOR_Y + STEP_H * (i + 1);
  const stepX = (i: number) => X0 + STEP_W * (i + 0.5);
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.6, 12);
      versions.forEach((v, i) => {
        const h = STEP_H * (i + 1);
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(STEP_W, h, 2.2),
          new THREE.MeshStandardMaterial({ color: i === versions.length - 1 ? 0x8514f5 : 0x3b3550, roughness: 0.6 }),
        );
        step.position.set(stepX(i), FLOOR_Y + h / 2, 0);
        scene.add(step);
        const num = sign(THREE, {
          w: 1.2,
          h: 0.5,
          draw(ctx, W, H) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.round(H * 0.8)}px ${SANS}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(v, W / 2, H / 2 + 3);
          },
        });
        num.position.set(stepX(i), FLOOR_Y + h - 0.3, 1.11);
        scene.add(num);
      });
      badges = [pill(THREE, 'OnPush ✓', '#4be3a0', 2.6, 0.7), pill(THREE, 'signal() ✓', '#4be3a0', 2.6, 0.7)];
      badges.forEach((b, i) => {
        b.position.set(5.8, 2.6 - i * 1, 0.5);
        b.scale.setScalar(0.001);
        scene.add(b);
      });
      crate = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.8 }));
      box.position.y = 0.4;
      const tag = pill(THREE, 'zone.js', '#6f8cff', 1.0, 0.35);
      tag.position.set(0, 0.45, 0.46);
      crate.add(box, tag);
      scene.add(crate);
      shadow = floorShadow(THREE, scene, 0);
    },
    update(rig, time, dt, beat, t) {
      stand(rig, stepX(0), 0.2);
      rig.pivot.scale.setScalar(SCALE);
      let expr: Expression = HAPPY;
      // Sur quelle marche? Étape 0: en bas (17). Étape 1: monte une marche toutes les 0.55 s.
      let pos = 0;
      if (beat >= 1) pos = beat === 1 ? Math.min(t / 0.55, versions.length - 1) : versions.length - 1;
      const i = Math.floor(pos);
      const f = pos - i;
      const climbing = beat === 1 && pos < versions.length - 1;
      const next = Math.min(i + 1, versions.length - 1);
      rig.pivot.position.x = lerp(stepX(i), stepX(next), ease(f));
      rig.pivot.position.y = lerp(stepTop(i), stepTop(next), ease(f)) + (climbing ? Math.sin(Math.PI * f) * 0.5 : 0);
      if (climbing) {
        rig.uniforms.uArmA.value = 0.3;
        rig.uniforms.uArmB.value = 0.8;
        expr = FOCUSED;
      }
      // Badges OnPush puis signal(), dans l'ordre.
      badges.forEach((b, k) => {
        const at = 0.3 + k * 0.9;
        b.scale.setScalar(size(beat >= 2 ? (beat === 2 ? pop((t - at) / 0.5) : 1) : 0));
      });
      if (beat === 2) {
        rig.pivot.rotation.y = 0.5;
        expr = gaze(HAPPY, 1.6, 0.6);
      }
      // La caisse zone.js à côté d'elle en haut… qu'elle pousse dans l'escalier.
      const topI = versions.length - 1;
      if (beat < 3 || t < 0.6) {
        crateFall = undefined;
        crate.position.set(stepX(topI) - 0.55, stepTop(topI), 0.3);
        crate.rotation.set(0, 0, 0);
        crate.visible = beat >= 1;
      } else {
        // Pas de sol en escalier: on la fait rebondir de marche en marche jusqu'en bas.
        crateFall ??= { vx: -2.6, vy: 2.2, spin: 3.5, bottom: 0, resting: false };
        const under = Math.max(0, Math.min(topI, Math.floor((crate.position.x - X0) / STEP_W)));
        const floor = crate.position.x < X0 ? FLOOR_Y : stepTop(under);
        fall(crate, crateFall, Math.min(dt, 0.05), floor);
        if (crateFall.resting && crate.position.x > X0 - 1.5) {
          crateFall.resting = false;
          crateFall.vy = 1.6;
          crateFall.vx = -2.4;
        }
      }
      if (beat === 3) {
        const kick = Math.sin(Math.PI * clamp01((t - 0.3) / 0.5));
        rig.uniforms.uArmA.value = 0.6 * kick;
        rig.pivot.rotation.y = -0.5 * kick;
        expr = t < 0.9 ? FOCUSED : t < 2 ? lerpExpression(HAPPY, IDEA, 0.5) : HAPPY;
        if (t > 1.6) rig.pivot.position.y += Math.abs(Math.sin((t - 1.6) * 5)) * 0.25; // elle saute de joie
      }
      shadow.position.set(rig.pivot.position.x, rig.pivot.position.y + 0.02, 0);
      shadow.scale.set(SCALE, 1, SCALE);
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 23 · Le mode hybride (à côté du code)
/**
 * Trois écrans sur une étagère; celui qui fige (gelé) dit quoi migrer.
 * 0. Elle repère l'écran gelé (« ! »).
 * 1. Coup de marteau: la glace vole en éclats, l'écran se remet à compter.
 */
function hybrid(): StageScript {
  let screens: Monitor[];
  let held: ReturnType<typeof hand>;
  let hammer: T.Group;
  let shards: { m: T.Mesh; f: Falling }[];
  const FROZEN = 1;
  const STRIKE = 0.9;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.4, 11.5);
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.15, 1.2), new THREE.MeshStandardMaterial({ color: 0x3b3550 }));
      shelf.position.set(4.8, 1.15, -0.4);
      scene.add(shelf);
      screens = [2.4, 4.8, 7.2].map((x) => {
        const s = monitor(THREE, 1.9, 1.3);
        s.group.position.set(x, 1.22 + s.lift, -0.4);
        scene.add(s.group);
        return s;
      });
      held = hand(rig, 'B');
      hammer = hammerProp(THREE);
      hammer.rotation.z = -0.3;
      held.holder.add(hammer);
      const ice = new THREE.MeshStandardMaterial({ color: 0xdff4ff, emissive: 0x9fd8ff, emissiveIntensity: 0.4, transparent: true, opacity: 0.85 });
      shards = Array.from({ length: 10 }, () => {
        const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.16 + Math.random() * 0.12), ice);
        m.visible = false;
        scene.add(m);
        return { m, f: { vx: 0, vy: 0, spin: 0, bottom: 0.1, resting: false } };
      });
      floorShadow(THREE, scene, 3.9).scale.set(0.9, 1, 1);
    },
    update(rig, time, dt, beat, t) {
      stand(rig, 3.9, 0.35);
      const step = Math.min(dt, 0.05);
      const live = (i: number) => String(Math.floor(time * 2 + i * 7) % 100);
      let expr: Expression = gaze(IDEA, 1.6, 1.6);
      const broken = beat >= 1 && t >= STRIKE;
      screens.forEach((s, i) => s.show(i === FROZEN && !broken ? '12' : live(i), i === FROZEN && !broken));
      if (beat === 0) {
        hammer.scale.setScalar(0.001);
        shards.forEach((s) => (s.m.visible = false));
        rig.uniforms.uArmA.value = 0.1 + Math.sin(time * 2) * 0.05;
        rig.body.rotation.x = -0.08;
      } else {
        hammer.scale.setScalar(size(pop(t / 0.4)));
        // On arme vers le bas, puis on frappe vers le haut, sur l'écran gelé.
        if (t < STRIKE - 0.15) rig.uniforms.uArmB.value = lerp(0.1, 0.4, ease(t / (STRIKE - 0.15)));
        else if (t < STRIKE) rig.uniforms.uArmB.value = lerp(0.4, 1.55, ((t - STRIKE + 0.15) / 0.15) ** 2);
        else rig.uniforms.uArmB.value = 1.55 - ease((t - STRIKE) / 0.6) * 0.9;
        rig.body.rotation.x = -0.1;
        if (broken) {
          const since = t - STRIKE;
          shards.forEach((s, i) => {
            if (!s.m.visible) {
              s.m.visible = true;
              s.m.position.set(4.8 + (Math.random() - 0.5) * 1.6, 2.9 + (Math.random() - 0.5) * 1, 0.2);
              s.f = { vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3, spin: (Math.random() - 0.5) * 12, bottom: 0.1, resting: false };
            }
            fall(s.m, s.f, step);
            s.m.rotation.x += s.f.spin * step;
            void i;
          });
          expr = since < 0.6 ? lerpExpression(HAPPY, BONK, Math.exp(-since * 4)) : gaze(HAPPY, 1.4, 1.4);
        } else {
          shards.forEach((s) => (s.m.visible = false));
          expr = gaze(FOCUSED, 1.6, 1.6);
        }
      }
      held.sync(false);
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 25 · Selectorless (à côté du code)
/**
 * Une boîte avec l'étiquette « <app-dog> ».
 * 1. Elle décolle l'étiquette: dessous, le nom de la classe, « DogCard ».
 */
function selectorless(): StageScript {
  let sticker: Sign;
  let stickerFall: Falling | undefined;
  let classTag: Sign;
  const BOX = { x: 7.2, w: 2.4, h: 2 };
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.3, 12.5);
      const box = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, BOX.h, 1.8), new THREE.MeshStandardMaterial({ color: 0xb98a56, roughness: 0.85 }));
      box.position.set(BOX.x, FLOOR_Y + BOX.h / 2, 0);
      scene.add(box);
      classTag = pill(THREE, 'DogCard', '#f637e3', 2.2, 0.7);
      classTag.position.set(BOX.x, FLOOR_Y + BOX.h * 0.55, 0.92);
      scene.add(classTag);
      sticker = sign(THREE, {
        w: 2.3,
        h: 0.8,
        draw(ctx, W, H) {
          roundRect(ctx, 4, 4, W - 8, H - 8, 16);
          ctx.fillStyle = '#f7f2e6';
          ctx.fill();
          ctx.fillStyle = '#5b5670';
          fitFont(ctx, '<app-dog>', 600, Math.round(H * 0.5), MONO, W - 40);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('<app-dog>', W / 2, H / 2 + 2);
        },
      });
      scene.add(sticker);
      floorShadow(THREE, scene, 3.4).scale.set(0.9, 1, 1);
    },
    update(rig, time, dt, beat, t) {
      stand(rig, 3.4, 0.45);
      let expr: Expression = gaze(CURIOUS, 1.6, -0.6);
      const peel = beat >= 1 ? clamp01((t - 0.4) / 0.4) : 0;
      if (beat === 0 || t < 0.8) {
        stickerFall = undefined;
        // Collée sur la boîte; au début de l'étape 1, un coin se soulève.
        sticker.position.set(BOX.x - peel * 0.3, FLOOR_Y + BOX.h * 0.55 + peel * 0.25, 0.95 + peel * 0.2);
        sticker.rotation.set(0, 0, peel * 0.35);
      } else {
        stickerFall ??= { vx: -2.2, vy: 2.6, spin: 4, bottom: 0.3, resting: false };
        fall(sticker, stickerFall, Math.min(dt, 0.05));
      }
      if (beat >= 1) {
        rig.uniforms.uArmB.value = 0.3 + 0.6 * Math.sin(Math.PI * clamp01(t / 0.9)); // elle tire l'étiquette
        expr = t < 0.8 ? gaze(FOCUSED, 1.6, -0.6) : gaze(lerpExpression(IDEA, HAPPY, ease((t - 1.3) / 0.6)), 1.5, -0.4);
        classTag.scale.setScalar(1 + (t > 0.8 && t < 1.4 ? 0.12 * Math.sin(((t - 0.8) / 0.6) * Math.PI) : 0));
      }
      rig.pivot.position.y += Math.sin(time * 1.3) * 0.02;
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 26 · Mutations
/**
 * 0. resource lit: elle lit un livre « resource », ravie.
 * 1. Et pour écrire?: un crayon dans la main, des « ? » autour d'elle.
 * 2. Pas d'API officielle, pour l'instant: une barrière de chantier; elle regarde l'horizon à la longue-vue.
 */
function mutations(): StageScript {
  let book: T.Group;
  let pencil: T.Group;
  let scope: Prop;
  let barrier: T.Group;
  let heldB: ReturnType<typeof hand>;
  let heldA: ReturnType<typeof hand>;
  let marks: ReturnType<typeof questionMarks>;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      rig.camera.position.set(0, 0.3, 11);
      heldB = hand(rig, 'B');
      heldA = hand(rig, 'A');
      // Le livre ouvert « resource ».
      book = new THREE.Group();
      const cover = new THREE.MeshStandardMaterial({ color: 0x6f8cff, roughness: 0.6 });
      for (const side of [-1, 1]) {
        const half = new THREE.Group();
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.04), cover);
        board.position.x = side * 0.36;
        const page = sign(THREE, {
          w: 0.62,
          h: 0.85,
          lit: true,
          draw(ctx, W, H) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#c9c4d6';
            for (let y = H * 0.25; y < H * 0.9; y += 12) ctx.fillRect(8, y, W - 16, 4);
            if (side < 0) {
              ctx.fillStyle = '#6f8cff';
              fitFont(ctx, 'resource', 700, 22, MONO, W - 12);
              ctx.fillText('resource', 6, H * 0.16);
            }
          },
        });
        page.position.set(side * 0.35, 0, 0.03);
        half.add(board, page);
        half.rotation.y = -side * 0.25;
        book.add(half);
      }
      book.position.y = 0.55;
      heldB.holder.add(book);
      // Le crayon.
      pencil = new THREE.Group();
      const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0xffd54a }));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xf1d3a8 }));
      tip.position.y = -0.54;
      tip.rotation.z = Math.PI;
      const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xff8fb8 }));
      eraser.position.y = 0.51;
      pencil.add(wood, tip, eraser);
      pencil.position.y = 0.5;
      pencil.rotation.z = 0.5;
      heldA.holder.add(pencil);
      // La longue-vue (même objet que l'ouverture du chapitre 7).
      scope = chapterProp(THREE, 'telescope');
      heldB.holder.add(scope.group);
      // La barrière de chantier.
      barrier = new THREE.Group();
      const stripes = sign(THREE, {
        w: 3.2,
        h: 0.5,
        lit: true,
        draw(ctx, W, H) {
          for (let x = -H; x < W + H; x += H) {
            ctx.fillStyle = Math.round(x / H) % 2 ? '#ffffff' : '#ff4d6d';
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + H, 0);
            ctx.lineTo(x + H * 2, H);
            ctx.lineTo(x + H, H);
            ctx.fill();
          }
        },
      });
      stripes.position.y = 1.3;
      barrier.add(stripes);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x2b2838 }));
        post.position.set(side * 1.3, 0.75, -0.05);
        barrier.add(post);
      }
      const apiSign = pill(THREE, 'mutation()', '#a39fb3', 2.4, 0.6);
      apiSign.position.set(0, 2.05, 0);
      barrier.add(apiSign);
      barrier.position.set(-4.4, FLOOR_Y, 0.4);
      scene.add(barrier);
      marks = questionMarks(THREE, scene, 1.2);
      floorShadow(THREE, scene, 1.2).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 1.2, 0.1);
      let expr: Expression = HAPPY;
      // 0: le livre (resource lit).
      const reading = beat === 0;
      book.scale.setScalar(size(reading ? pop(t / 0.5) : 0));
      if (reading) {
        rig.uniforms.uArmB.value = 0.95;
        rig.body.rotation.x = 0.06;
        expr = gaze(HAPPY, 1.2, 0.8);
        book.rotation.y = Math.sin(time * 0.8) * 0.06;
      }
      // 1: le crayon et les « ? » (et pour écrire?).
      const writing = beat === 1;
      pencil.scale.setScalar(size(writing ? pop(t / 0.5) : 0));
      marks.update(writing ? t - 0.3 : -1, writing ? 0 : 1);
      if (writing) {
        rig.uniforms.uArmA.value = -0.55 + Math.sin(time * 3) * 0.05; // le crayon contre la tempe
        rig.uniforms.uArmB.value = 0.1;
        rig.pivot.rotation.z = 0.08;
        expr = gaze(CURIOUS, -0.6, 1.2);
      }
      // 2: la barrière et la longue-vue.
      const horizon = beat === 2;
      barrier.scale.setScalar(size(horizon ? pop(t / 0.5) : 0));
      scope.group.scale.setScalar(size(horizon ? pop((t - 0.3) / 0.5) : 0));
      scope.update(time);
      if (horizon) {
        rig.pivot.rotation.y = -0.35;
        rig.uniforms.uArmB.value = 1.25;
        rig.body.rotation.x = -0.06;
        expr = gaze(CURIOUS, -1.4, 1);
      }
      heldA.sync();
      heldB.sync();
      look(rig, expr);
    },
  };
}

// ---------------------------------------------------------------- 27 · Trois choses
/**
 * Trois cartes, une par étape: 1 une cloche (dire à Angular quand ça change),
 * 2 un signal (les signaux d'abord), 3 des marches (migrer par petites étapes).
 */
function threeThings(): StageScript {
  let cards: Sign[];
  const icons: Draw[] = [
    // Une cloche qui sonne.
    (ctx, W, H) => {
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.moveTo(W * 0.3, H * 0.72);
      ctx.quadraticCurveTo(W * 0.3, H * 0.3, W * 0.5, H * 0.28);
      ctx.quadraticCurveTo(W * 0.7, H * 0.3, W * 0.7, H * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(W * 0.24, H * 0.7, W * 0.52, H * 0.05);
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.8, W * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.5, W * 0.32, s < 0 ? Math.PI * 0.85 : -Math.PI * 0.15, s < 0 ? Math.PI * 1.15 : Math.PI * 0.15);
        ctx.stroke();
      }
    },
    // Un signal: un point vert et ses ondes.
    (ctx, W, H) => {
      ctx.fillStyle = '#4be3a0';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.55, W * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4be3a0';
      ctx.lineWidth = 9;
      for (const r of [0.18, 0.28, 0.38]) {
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.55, W * r, -Math.PI * 0.8, -Math.PI * 0.2);
        ctx.stroke();
      }
    },
    // Des petites marches.
    (ctx, W, H) => {
      ctx.fillStyle = '#f637e3';
      for (let i = 0; i < 4; i++) ctx.fillRect(W * (0.2 + i * 0.15), H * (0.75 - i * 0.12), W * 0.15, H * (0.12 + i * 0.12));
    },
  ];
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      cards = icons.map((icon, i) => {
        const card = sign(THREE, {
          w: 2.6,
          h: 3.2,
          draw(ctx, W, H) {
            roundRect(ctx, 6, 6, W - 12, H - 12, 40);
            ctx.fillStyle = '#17151f';
            ctx.fill();
            ctx.lineWidth = 8;
            ctx.strokeStyle = '#2c2838';
            ctx.stroke();
            ctx.fillStyle = '#f637e3';
            ctx.font = `700 ${Math.round(H * 0.24)}px ${SANS}`;
            ctx.textAlign = 'center';
            ctx.fillText(String(i + 1), W / 2, H * 0.26);
            ctx.save();
            ctx.translate(0, H * 0.25);
            icon(ctx, W, H * 0.72);
            ctx.restore();
          },
        });
        card.position.set(-6.2 + i * 3.1, 0.4, 0);
        card.scale.setScalar(0.001);
        scene.add(card);
        return card;
      });
      floorShadow(THREE, scene, 4.6).scale.set(0.9, 1, 1);
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 4.6, -0.35);
      // Elle présente chaque carte d'un geste du bras (côté gauche, vers les cartes).
      cards.forEach((c, i) => {
        const shown = beat > i + 1 ? 1 : beat === i + 1 ? pop(t / 0.6) : 0;
        c.scale.setScalar(size(shown));
        c.position.y = 0.4 + (beat === i + 1 ? Math.sin(time * 2) * 0.06 : 0);
        c.rotation.y = beat === i + 1 ? Math.sin(time * 1.2) * 0.08 : 0;
      });
      const presenting = beat >= 1 ? Math.sin(Math.PI * clamp01(t / 0.9)) : 0;
      rig.uniforms.uArmA.value = 0.35 * presenting - 0.05;
      rig.pivot.position.y += Math.sin(time * 1.3) * 0.02;
      const lookAt = beat >= 1 ? -6.2 + (beat - 1) * 3.1 : 0;
      look(rig, gaze(HAPPY, Math.max(-1.8, (lookAt - 4.6) * 0.25), 0.4));
    },
  };
}

// ---------------------------------------------------------------- 28 · Merci!
/**
 * La danse du titre, avec les lunettes de soleil et le cocktail; tous les accessoires du talk
 * pleuvent autour d'elle (canne, moustache, lunettes du papy, marteau, microscope, « ? »).
 */
function finale(): StageScript {
  let held: ReturnType<typeof hand>;
  let rain: { obj: T.Object3D; f: Falling; at: number; x: number }[];
  const PERIOD = 7;
  return {
    setup(rig) {
      const { THREE, scene } = rig;
      held = hand(rig, 'B');
      held.holder.add(cocktail(THREE));
      sunglasses(rig, 0xe90464);
      const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.6 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.8, roughness: 0.3 });
      const white = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.95 });
      const cane = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 10), wood);
      const crook = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 16, Math.PI), wood);
      crook.position.set(0.18, 0.8, 0);
      cane.add(stick, crook);
      const mustache = new THREE.Group();
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 - k * 0.025, 12, 8), white);
          puff.position.set(side * (0.08 + k * 0.17), -k * k * 0.02, 0);
          mustache.add(puff);
        }
      }
      const glasses = new THREE.Group();
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 24), gold);
        ring.position.x = side * 0.3;
        glasses.add(ring);
      }
      const marks = new THREE.Group();
      marks.add(questionMarkMesh(THREE, new THREE.MeshStandardMaterial({ color: 0xd60aff, emissive: 0xd60aff, emissiveIntensity: 0.2 })));
      const scope = buildMicroscope(THREE).group;
      scope.scale.setScalar(0.7);
      const items: T.Object3D[] = [cane, mustache, glasses, hammerProp(THREE), scope, marks, cocktail(THREE)];
      rain = items.map((obj, i) => {
        scene.add(obj);
        return { obj, f: { vx: 0, vy: 0, spin: 0, bottom: 0.2, resting: false }, at: i * (PERIOD / items.length), x: -0.5 + ((i * 3.7) % 8.6) };
      });
      floorShadow(THREE, scene, 4.6).scale.set(0.9, 1, 1);
    },
    update(rig, time, dt, _beat, t) {
      // La danse du titre (118 bpm): rebond, déhanché, bras qui pompent, pas chassé.
      stand(rig, 4.6, 0);
      const beat = (time * 118) / 60;
      const half = Math.sin(Math.PI * beat);
      const hop = Math.abs(half);
      rig.pivot.position.y = rig.baseY + hop * 0.22;
      rig.body.scale.set(1 + (1 - hop) * 0.05, 1 - (1 - hop) * 0.07, 1 + (1 - hop) * 0.05);
      rig.pivot.rotation.z = half * 0.1;
      rig.pivot.rotation.y = -0.25 + Math.sin((Math.PI * beat) / 4) * 0.45;
      rig.uniforms.uArmA.value = Math.sin(2 * Math.PI * beat) * 0.35;
      rig.uniforms.uArmB.value = 0.7 + half * 0.35;
      rig.uniforms.uLegs.value.set(Math.max(0, half), Math.max(0, -half));
      held.sync();
      look(rig, CHILL);
      // La pluie d'accessoires: chacun tombe à son tour, rebondit, reste un moment, disparaît.
      const step = Math.min(dt, 0.05);
      for (const r of rain) {
        const local = (t - r.at + PERIOD * 10) % PERIOD;
        if (local < step * 1.5 || r.obj.userData['cycle'] === undefined) {
          r.obj.userData['cycle'] = 1;
          r.obj.position.set(r.x, 6, -0.5 + Math.random());
          r.obj.rotation.set(0, Math.random() * 0.6 - 0.3, Math.random() * 2);
          r.f = { vx: (Math.random() - 0.5) * 0.8, vy: 0, spin: (Math.random() - 0.5) * 6, bottom: 0.25, resting: false };
        }
        fall(r.obj, r.f, step);
        r.obj.scale.setScalar(size(local > PERIOD - 1 ? PERIOD - local : 1));
      }
    },
  };
}
