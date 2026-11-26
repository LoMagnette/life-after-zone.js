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
  STEP_RATE,
  type StageRig,
  type StageScript,
  floorShadow,
  lerpExpression,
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
};

type ThreeModule = typeof import('three');

// ---------------------------------------------------------------- outils
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 → 1 avec un rebond élastique (apparition « pop »). */
const pop = (x: number) => {
  const t = clamp01(x);
  return t === 0 ? 0.001 : 1 - Math.exp(-t * 6) * Math.cos(t * 12);
};
/** Une échelle jamais nulle (three.js n'aime pas les matrices dégénérées). */
const size = (k: number) => Math.max(k, 0.001);

/** Pose de base, à surcharger: debout, de face, bras au repos. */
function stand(rig: StageRig, x: number, turn = 0): void {
  rig.pivot.position.set(x, rig.baseY, 0);
  rig.pivot.rotation.set(0, turn, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.body.scale.set(1, 1, 1);
  rig.uniforms.uArmA.value = -0.05;
  rig.uniforms.uArmB.value = 0.1;
  rig.uniforms.uLegs.value.set(0, 0);
}

/** Marche: petits sauts et jambes alternées (amount 0..1). Retourne la hauteur du saut. */
function walkCycle(rig: StageRig, t: number, amount: number): number {
  const step = Math.sin(Math.PI * t * STEP_RATE);
  rig.uniforms.uLegs.value.set(Math.max(0, step) * amount, Math.max(0, -step) * amount);
  rig.uniforms.uArmA.value += step * 0.3 * amount;
  rig.uniforms.uArmB.value -= step * 0.3 * amount;
  rig.pivot.rotation.z -= step * 0.05 * amount;
  return Math.abs(step) * 0.2 * amount;
}

/** Déplacement de `from` à `to` entre t0 et t1 en marchant (départ et arrêt en douceur). */
function walkTo(rig: StageRig, t: number, t0: number, t1: number, from: number, to: number): void {
  const k = clamp01((t - t0) / (t1 - t0));
  rig.pivot.position.x = lerp(from, to, ease(k));
  const walking = t > t0 && t < t1 ? Math.sin(Math.PI * k) : 0;
  rig.pivot.position.y += walkCycle(rig, t - t0, walking);
}

/**
 * Un bras « rigide » qui suit le bras du shader (même épaule, même angle), avec un support à la main
 * mesuré en unités du monde et gardé droit: on y pose les objets tenus.
 */
function hand(rig: StageRig, side: 'A' | 'B'): { holder: T.Group; sync(upright?: boolean): void } {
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

type Draw = (ctx: CanvasRenderingContext2D, W: number, H: number) => void;
type Sign = T.Mesh & { redraw(draw?: Draw): void };

/** Un panneau plat dessiné sur un canvas (texte, icônes), en unités du monde (128 px par unité). */
function sign(THREE: ThreeModule, opts: { w: number; h: number; draw: Draw; lit?: boolean }): Sign {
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const SANS = 'Dosis, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Police qui tient dans `maxW` px: on part de `px` et on réduit si besoin. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, family: string, maxW: number): void {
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
function look(rig: StageRig, expr: Expression, blink = true): void {
  rig.face.set(expr, blink ? rig.blink : 0);
}

/** Décale les yeux d'une expression (regarder vers un point). */
function gaze(expr: Expression, dx: number, dy: number): Expression {
  return expr.map((f, i) => (i === 2 || i === 3 ? [f[0] + dx, f[1] + dy, f[2], f[3], f[4]] : f)) as unknown as Expression;
}

const HAPPY: Expression = [
  [0, 1.2, 1, 1, 0.05],
  [0, 1.2, 1, 1, -0.05],
  [0, 0.4, 1, 0.75, 0],
  [0, 0.4, 1, 0.75, 0],
  [0, 0.3, 1.15, 1.05, 0],
];
const TIRED: Expression = [
  [0, -0.6, 1, 1, -0.12],
  [0, -0.6, 1, 1, 0.12],
  [0, -0.6, 1, 0.45, 0],
  [0, -0.6, 1, 0.45, 0],
  [0, -0.2, 0.7, 0.55, 0],
];
const STRAIN: Expression = [
  [0.4, -1, 1, 1, -0.3],
  [-0.4, -1, 1, 1, 0.3],
  [0, -0.3, 1.1, 0.25, 0],
  [0, -0.3, 1.1, 0.25, 0],
  [0, -0.6, 0.9, 0.45, 0],
];
/** « Non. »: sourcils froncés, bouche pincée (le videur). */
const STERN: Expression = [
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
function cocktail(THREE: ThreeModule): T.Group {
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
function sunglasses(rig: StageRig, frameColor: number): T.Group {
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
