import type * as T from 'three';
import { FLOOR_Y, type StageRig, type StageScript, buildDogHead, sweatDrops } from './scenes';
import {
  type Sign,
  HAPPY,
  MONO,
  SANS,
  STRAIN,
  TIRED,
  clamp01,
  cocktail,
  ease,
  fitFont,
  gaze,
  hand,
  lerp,
  look,
  pop,
  sign,
  size,
  stand,
  sunglasses,
  walkCycle,
  walkTo,
} from './stages';

/**
 * Le deck « stop motion »: un plateau en carton et en bois, la mascotte et un bouvier des Flandres
 * en pâte à modeler. Le rendu est figé à 12 images par seconde par ThreeScene (`stopMotion`),
 * avec un léger tremblement d'une image à l'autre: on n'anime que des poses, le reste suit.
 *
 * Repères: caméra en (0, 0.3, 11), sol en y = FLOOR_Y, mur du fond en z = -4.
 * Le texte vit dans la page, sur des cartes en papier à gauche: les personnages jouent à droite (x > 0).
 */
export const CLAY: Record<string, () => StageScript> = {
  'clay-title': titleSet,
  'clay-idle': () => idleSet({}),
  'clay-idle-lie': () => idleSet({ dog: 'lie' }),
  'clay-idle-swap': () => idleSet({ mascotX: 2.4, dogX: 6.2 }),
  'clay-zone': zoneSet,
  'clay-signals': signalsSet,
  'clay-zoneless': zonelessSet,
  'clay-onpush': onPushSet,
  'clay-relax': relaxSet,
  'clay-service': serviceSet,
  'clay-fetch': fetchSet,
  'clay-stairs': stairsSet,
  'clay-merci': merciSet,
};

type ThreeModule = typeof import('three');

// ---------------------------------------------------------------- outils
/** Pseudo-aléatoire déterministe: le même plateau à chaque visite. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PI = Math.PI;
/** Bosse 0 → 1 → 0 entre a et b. */
const bump = (x: number, a: number, b: number) => (x <= a || x >= b ? 0 : Math.sin((PI * (x - a)) / (b - a)));
/** Interpolation douce d'une étape (0 → 1 entre a et b). */
const span = (x: number, a: number, b: number) => ease((x - a) / (b - a));

function shadows(obj: T.Object3D): void {
  obj.traverse((o) => {
    if ((o as T.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/** Un cylindre fin tendu entre deux points (corde, laisse). */
function stretchBetween(THREE: ThreeModule, mesh: T.Mesh, a: T.Vector3, b: T.Vector3): void {
  const d = new THREE.Vector3().subVectors(b, a);
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, Math.max(d.length(), 0.001), 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

// ---------------------------------------------------------------- textures peintes
function canvasTexture(THREE: ThreeModule, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Carton peint à la main: dégradé prune, coups de pinceau, fibres. */
function backdropTexture(THREE: ThreeModule): T.CanvasTexture {
  return canvasTexture(THREE, 1024, 512, (ctx) => {
    const rand = rng(11);
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#4a2f5c');
    g.addColorStop(0.55, '#7a4a78');
    g.addColorStop(1, '#a8687a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
    // Coups de pinceau larges et irréguliers.
    for (let i = 0; i < 260; i++) {
      const x = rand() * 1024;
      const y = rand() * 512;
      const light = rand() < 0.5;
      ctx.strokeStyle = light ? `rgba(255,220,240,${0.02 + rand() * 0.05})` : `rgba(30,10,40,${0.03 + rand() * 0.06})`;
      ctx.lineWidth = 6 + rand() * 26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 30 + rand() * 60, y + (rand() - 0.5) * 30, x + 60 + rand() * 120, y + (rand() - 0.5) * 20);
      ctx.stroke();
    }
    // Fibres du carton.
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(${rand() < 0.5 ? '255,235,220' : '20,0,30'},${0.05 + rand() * 0.08})`;
      ctx.fillRect(rand() * 1024, rand() * 512, 1 + rand() * 6, 1);
    }
  });
}

/** Plateau en bois: lattes, veines, nuances. */
function floorTexture(THREE: ThreeModule): T.CanvasTexture {
  const tex = canvasTexture(THREE, 1024, 512, (ctx) => {
    const rand = rng(23);
    const planks = 8;
    const ph = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const base = [ [196, 140, 88], [184, 128, 78], [205, 152, 98], [176, 120, 72] ][p % 4];
      const v = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
      ctx.fillRect(0, p * ph, 1024, ph);
      // Veines.
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(90,50,20,${0.08 + rand() * 0.14})`;
        ctx.lineWidth = 0.8 + rand() * 1.8;
        const y = p * ph + rand() * ph;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 1024; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * (2 + rand() * 4));
        ctx.stroke();
      }
      // Joints entre les lattes, et quelques coupes.
      ctx.fillStyle = 'rgba(60,30,12,0.55)';
      ctx.fillRect(0, p * ph, 1024, 2);
      const cut = rand() * 1024;
      ctx.fillRect(cut, p * ph, 2, ph);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.4);
  return tex;
}

/** Carton brun (caisses, marches, boîtes). */
function kraftTexture(THREE: ThreeModule, seed = 5): T.CanvasTexture {
  return canvasTexture(THREE, 256, 256, (ctx) => {
    const rand = rng(seed);
    ctx.fillStyle = '#c49a6c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${rand() < 0.5 ? '255,240,210' : '90,60,30'},${0.06 + rand() * 0.1})`;
      ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 4, 1);
    }
    // Cannelures, visibles en biais.
    for (let y = 0; y < 256; y += 9) {
      ctx.fillStyle = 'rgba(120,80,40,0.08)';
      ctx.fillRect(0, y, 256, 3);
    }
  });
}

// ---------------------------------------------------------------- le plateau
export interface Studio {
  key: T.DirectionalLight;
}

/**
 * Le plateau commun à toutes les slides: mur en carton peint, plancher, éclairage de studio avec
 * de vraies ombres portées (c'est ce qui fait « maquette »). La mascotte projette aussi son ombre.
 */
export function studio(rig: StageRig, camera: { x?: number; y?: number; z?: number } = {}): Studio {
  const { THREE, scene } = rig;
  // On remplace l'éclairage par défaut de la scène mascotte.
  scene.children.filter((o) => (o as T.Light).isLight).forEach((l) => scene.remove(l));

  scene.add(new THREE.HemisphereLight(0xfff2e0, 0x4a3040, 1.1));
  const key = new THREE.DirectionalLight(0xffe4c4, 2.4);
  key.position.set(-6, 10, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 10, bottom: -8, near: 1, far: 40 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 3;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8b6ff, 0.55);
  fill.position.set(8, 3, 7);
  scene.add(fill);
  // Contre-jour rose: détache le poil noir du bouvier et le haut de la mascotte du fond.
  const rim = new THREE.DirectionalLight(0xff9fd0, 1.1);
  rim.position.set(6, 5, -6);
  scene.add(rim);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 20),
    new THREE.MeshStandardMaterial({ map: backdropTexture(THREE), roughness: 0.95 }),
  );
  wall.position.set(0, FLOOR_Y + 10, -4);
  wall.receiveShadow = true;
  scene.add(wall);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 16),
    new THREE.MeshStandardMaterial({ map: floorTexture(THREE), roughness: 0.75 }),
  );
  floor.rotation.x = -PI / 2;
  floor.position.set(0, FLOOR_Y, 4);
  floor.receiveShadow = true;
  scene.add(floor);

  // Une plinthe arrondie entre le mur et le sol, comme un fond de studio.
  const cove = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 44, 16, 1, true, PI, PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x8c5a6c, roughness: 0.95, side: THREE.DoubleSide }),
  );
  cove.rotation.z = PI / 2;
  cove.position.set(0, FLOOR_Y + 0.6, -3.4);
  cove.receiveShadow = true;
  scene.add(cove);

  rig.camera.position.set(camera.x ?? 0, camera.y ?? 0.3, camera.z ?? 11);
  rig.camera.lookAt(camera.x ?? 0, -0.3, 0);

  // La mascotte projette son ombre, déformations des bras et des jambes comprises.
  rig.mesh.castShadow = true;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = rig.material.onBeforeCompile;
  rig.mesh.customDepthMaterial = depth;
  // À cette taille, elle tient dans la moitié droite sans être coupée (les scènes peuvent changer).
  rig.pivot.scale.setScalar(0.8);
  return { key };
}

// ---------------------------------------------------------------- le bouvier des Flandres
export interface BouvierPose {
  /** Trot (0..1) et position dans le cycle. */
  trot: number;
  /** Assis (0..1), couché (0..1). */
  sit: number;
  lie: number;
  /** Aboiement (0..1): museau levé, oreilles dressées. */
  bark: number;
  /** Queue qui remue (0..1), langue sortie (0..1). */
  wag: number;
  pant: number;
  /** Tête: rotation gauche/droite, haut/bas, inclinaison (radians). */
  yaw: number;
  pitch: number;
  tilt: number;
  /** Patte avant droite levée (0..1): appuyer sur un bouton, dire bonjour. */
  paw: number;
  /** Yeux fermés (il dort). */
  sleep: number;
}

export interface Bouvier {
  root: T.Group;
  head: T.Group;
  pose: BouvierPose;
  /** Point de la gueule (monde), pour y accrocher une balle ou une corde. */
  mouth(target: T.Vector3): T.Vector3;
  update(time: number): void;
}

const LEG = 2.4;
const PAW = 0.25;
/** Taille dans le monde: environ 3.4 de haut, tête comprise (la mascotte fait 5.6). */
export const DOG_SCALE = 0.46;

function restPose(): BouvierPose {
  return { trot: 0, sit: 0, lie: 0, bark: 0, wag: 0, pant: 0, yaw: 0, pitch: 0, tilt: 0, paw: 0, sleep: 0 };
}

/** Touffes de poil coniques, comme sur la tête (buildDogHead), posées par zones. */
function fur(
  THREE: ThreeModule,
  rand: () => number,
  zones: { n: number; at: () => T.Vector3; dir: (p: T.Vector3) => T.Vector3; len: [number, number]; thick?: number; colors?: number[] }[],
): T.InstancedMesh {
  const palette = [0x18181b, 0x202024, 0x2b2b30, 0x2b2b30, 0x3a3835, 0x4d463d];
  const geo = new THREE.ConeGeometry(0.26, 1, 6);
  geo.translate(0, 0.5, 0);
  const total = zones.reduce((s, z) => s + z.n, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), total);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  let i = 0;
  for (const z of zones) {
    for (let k = 0; k < z.n; k++) {
      const p = z.at();
      const d = z.dir(p).normalize();
      const len = z.len[0] + (z.len[1] - z.len[0]) * rand();
      const w = (z.thick ?? 1) * (0.8 + rand() * 0.5);
      q.setFromUnitVectors(up, d);
      m4.compose(p, q, new THREE.Vector3(w, len, w));
      mesh.setMatrixAt(i, m4);
      const c = z.colors ?? palette;
      mesh.setColorAt(i, col.setHex(c[Math.floor(rand() * c.length)]));
      i++;
    }
  }
  return mesh;
}

/**
 * Le bouvier entier: corps carré et hirsute, quatre pattes, petite queue, et la tête de buildDogHead.
 * Construit en « unités chien », de face vers +z, les pattes posées en y = 0; `root` met à l'échelle.
 * On règle `pose` puis on appelle update(): trot, assis, couché, aboiement, queue, langue.
 */
export function buildBouvier(THREE: ThreeModule, seed = 3): Bouvier {
  const rand = rng(seed);
  const r = (a: number, b: number) => a + (b - a) * rand();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const side = () => (rand() < 0.5 ? -1 : 1);
  const coat = new THREE.MeshStandardMaterial({ color: 0x232328, flatShading: true, roughness: 1 });

  const root = new THREE.Group();
  root.scale.setScalar(DOG_SCALE);
  // Bassin: le corps pivote autour du haut des pattes arrière (s'asseoir, se coucher).
  const hips = new THREE.Group();
  root.add(hips);

  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 1.9);
  hips.add(torso);
  torso.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 4.8), coat));
  torso.add(
    fur(THREE, rand, [
      { n: 170, len: [0.5, 0.9], at: () => V(r(-1.3, 1.3), r(1.0, 1.25), r(-2.4, 2.4)), dir: (p) => V(p.x * 0.5, 1, r(-0.7, 0)) },
      { n: 230, len: [0.7, 1.2], at: () => V(side() * 1.3, r(-1.2, 1.1), r(-2.4, 2.4)), dir: (p) => V(Math.sign(p.x) * 0.7, r(-1.1, -0.5), r(-0.3, 0.2)) },
      { n: 80, len: [0.7, 1.1], at: () => V(r(-1.2, 1.2), r(-1.2, 1.1), r(2.3, 2.5)), dir: (p) => V(p.x * 0.3, -0.7, 0.8) },
      { n: 60, len: [0.6, 1.0], at: () => V(r(-1.2, 1.2), r(-1.0, 1.1), r(-2.5, -2.3)), dir: (p) => V(p.x * 0.3, -0.5, -0.9) },
      { n: 70, len: [0.8, 1.3], at: () => V(r(-1.2, 1.2), -1.2, r(-2.0, 2.2)), dir: () => V(r(-0.4, 0.4), -1, r(-0.3, 0.3)) },
    ]),
  );

  // Tête, un peu plus petite que celle de la scène « chien ».
  const neck = new THREE.Group();
  neck.position.set(0, 3.0, 4.4);
  hips.add(neck);
  const { head, ears } = buildDogHead(THREE);
  head.scale.setScalar(0.85);
  head.position.set(0, 0.2, 0.3);
  neck.add(head);
  // Langue (il halète quand il est content) et paupières (il dort).
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8607a, roughness: 0.4 }),
  );
  tongue.scale.set(1, 0.35, 1.3);
  tongue.position.set(0, -0.95, 2.2);
  head.add(tongue);
  const lids = [-1, 1].map((s) => {
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), coat);
    lid.position.set(s * 0.62, 0.47, 1.53);
    lid.scale.setScalar(0.001);
    head.add(lid);
    return lid;
  });

  // Queue: un court plumeau dressé.
  const tail = new THREE.Group();
  tail.position.set(0, 2.0, -0.6);
  hips.add(tail);
  const tailInner = new THREE.Group();
  tailInner.rotation.x = -0.7;
  tail.add(tailInner);
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), coat);
  stub.position.y = 0.5;
  tailInner.add(stub);
  tailInner.add(fur(THREE, rand, [{ n: 30, len: [0.4, 0.7], at: () => V(r(-0.2, 0.2), r(0.1, 1.1), r(-0.2, 0.2)), dir: (p) => V(p.x, 0.6, p.z) }]));

  // Pattes: pivot en haut, poil long qui tombe jusqu'aux pieds.
  const legAt = [
    V(-0.85, 0, 3.8), // avant gauche
    V(0.85, 0, 3.8), // avant droite
    V(-0.85, 0, 0), // arrière gauche
    V(0.85, 0, 0), // arrière droite
  ];
  const legs = legAt.map((p, i) => {
    const pivot = new THREE.Group();
    pivot.position.copy(p);
    hips.add(pivot);
    const inner = new THREE.Group();
    pivot.add(inner);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, LEG, 8), coat);
    bone.position.y = -LEG / 2;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 1 }));
    paw.scale.set(1, 0.55, 1.25);
    paw.position.set(0, -LEG - 0.02, 0.15);
    inner.add(bone, paw);
    inner.add(
      fur(THREE, rng(seed * 10 + i), [
        {
          n: 46,
          len: [0.45, 0.85],
          at: () => {
            const a = rand() * PI * 2;
            return V(Math.cos(a) * 0.4, r(-LEG * 0.95, -0.2), Math.sin(a) * 0.4);
          },
          dir: (q) => V(q.x * 1.5, -1, q.z * 1.5),
        },
      ]),
    );
    return { pivot, inner, front: i < 2 };
  });

  shadows(root);
  const pose = restPose();
  const mouthAt = new THREE.Vector3(0, -0.8, 2.6);

  return {
    root,
    head,
    pose,
    mouth(target) {
      root.updateMatrixWorld(true);
      return head.localToWorld(target.copy(mouthAt));
    },
    update(time) {
      const p = pose;
      const sit = clamp01(p.sit) * (1 - clamp01(p.lie));
      const lie = clamp01(p.lie);
      // Trot: pattes en diagonale, petit rebond.
      const phase = time * 9;
      const bob = Math.abs(Math.sin(phase)) * 0.25 * p.trot;
      const standY = LEG + PAW;
      hips.position.set(0, lerp(lerp(standY, 1.45, sit), 1.0, lie) + bob, -1.9);
      hips.rotation.set(lerp(-0.5 * sit, 0, lie) + Math.sin(phase * 2) * 0.03 * p.trot, 0, 0);
      legs.forEach((leg, i) => {
        const swing = Math.sin(phase + (i === 0 || i === 3 ? 0 : PI)) * 0.55 * p.trot;
        let rx = swing;
        let sy = 1;
        if (leg.front) {
          // Assis, les pattes avant restent droites et s'allongent pour toucher le sol.
          rx += 0.5 * sit;
          sy = lerp(1, 1.16, sit);
          // Couché: pattes avant à plat devant lui.
          rx = lerp(rx, -1.45, lie);
          sy = lerp(sy, 0.85, lie);
          if (i === 1) rx = lerp(rx, -1.25, clamp01(p.paw) * (1 - lie));
        } else {
          rx = lerp(rx + -0.95 * sit, -1.5, lie);
          sy = lerp(lerp(1, 0.62, sit), 0.7, lie);
        }
        leg.pivot.rotation.x = rx;
        leg.inner.scale.y = sy;
      });
      // Tête: elle garde l'horizon quand il s'assoit.
      neck.rotation.set(0.5 * sit + p.pitch - 0.38 * p.bark + 0.3 * lie, p.yaw, p.tilt);
      neck.position.y = lerp(3.0, 2.4, lie);
      ears.forEach((e) => (e.rotation.x = 0.2 - 0.4 * p.bark + Math.sin(time * 7 + (e.userData['side'] as number)) * 0.06));
      tail.rotation.set(0, Math.sin(time * 16) * 0.7 * p.wag, Math.sin(time * 16) * 0.3 * p.wag);
      tongue.scale.set(size(p.pant), size(0.35 * p.pant), size(1.3 * p.pant));
      tongue.position.y = -0.95 - 0.12 * Math.abs(Math.sin(time * 10)) * p.pant;
      lids.forEach((l) => l.scale.setScalar(size(p.sleep)));
    },
  };
}

// ---------------------------------------------------------------- découpes en papier
const INK = '#2a2230';

/** Bulle « Wouf ! » découpée dans du papier. */
function bubble(THREE: ThreeModule, text: string, w = 2.3, h = 1.2): Sign {
  return sign(THREE, {
    w,
    h,
    draw(ctx, W, H) {
      const rand = rng(text.length * 7);
      ctx.beginPath();
      const cx = W / 2;
      const cy = H * 0.45;
      const n = 18;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * PI * 2;
        const k = i % 2 ? 0.86 : 1;
        const rx = (W / 2 - 12) * k * (0.95 + rand() * 0.05);
        const ry = (H * 0.42 - 8) * k * (0.95 + rand() * 0.05);
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = '#fbf6ea';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fitFont(ctx, text, 800, Math.round(H * 0.34), SANS, W * 0.7);
      ctx.fillText(text, cx, cy + 3);
    },
  });
}

/** Étiquette en papier (texte noir sur papier crème, bord légèrement irrégulier). */
function paperTag(THREE: ThreeModule, text: string, w: number, h: number, opts: { mono?: boolean; color?: string; ink?: string } = {}): Sign {
  return sign(THREE, {
    w,
    h,
    lit: true,
    draw(ctx, W, H) {
      const rand = rng(text.length * 13 + 1);
      ctx.beginPath();
      const j = () => (rand() - 0.5) * 8;
      ctx.moveTo(8 + j(), 8 + j());
      ctx.lineTo(W - 8 + j(), 8 + j());
      ctx.lineTo(W - 8 + j(), H - 8 + j());
      ctx.lineTo(8 + j(), H - 8 + j());
      ctx.closePath();
      ctx.fillStyle = opts.color ?? '#f6efe0';
      ctx.fill();
      ctx.fillStyle = opts.ink ?? INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fitFont(ctx, text, 700, Math.round(H * 0.5), opts.mono ? MONO : SANS, W - 40);
      ctx.fillText(text, W / 2, H / 2 + 2);
    },
  });
}

/** Petite caisse ou boîte en carton (sans couvercle, avec deux rabats). */
function cardboardBox(THREE: ThreeModule, w = 1.3, h = 1.1, d = 1.1, seed = 5): { group: T.Group; flaps: T.Group[] } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: kraftTexture(THREE, seed), roughness: 0.9 });
  const inside = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 });
  const t = 0.06;
  const add = (geo: T.BufferGeometry, x: number, y: number, z: number, m: T.Material = mat) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(w, t, d), 0, t / 2, 0);
  add(new THREE.BoxGeometry(w, h, t), 0, h / 2, d / 2);
  add(new THREE.BoxGeometry(w, h, t), 0, h / 2, -d / 2);
  add(new THREE.BoxGeometry(t, h, d), w / 2, h / 2, 0);
  add(new THREE.BoxGeometry(t, h, d), -w / 2, h / 2, 0);
  add(new THREE.BoxGeometry(w - 2 * t, t, d - 2 * t), 0, h * 0.75, 0, inside);
  // Rabats avant et arrière, qui s'ouvrent quand on regarde dedans.
  const flaps = [1, -1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(0, h, (s * d) / 2);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(w, t, d / 2), mat);
    flap.position.z = (-s * d) / 4;
    hinge.add(flap);
    group.add(hinge);
    hinge.userData['side'] = s;
    return hinge;
  });
  shadows(group);
  return { group, flaps };
}

/** Rabats: 0 = fermés, 1 = grands ouverts. */
function openFlaps(flaps: T.Group[], k: number): void {
  flaps.forEach((f) => (f.rotation.x = (f.userData['side'] as number) * (0.05 + 1.9 * k)));
}

// ---------------------------------------------------------------- les personnages: positions communes
function addDog(rig: StageRig, x: number, z = 1.4, seed = 3): Bouvier {
  const dog = buildBouvier(rig.THREE, seed);
  dog.root.position.set(x, FLOOR_Y, z);
  rig.scene.add(dog.root);
  return dog;
}

/** La mascotte pointe la carte à gauche (bras levé). */
function pointLeft(rig: StageRig, k: number): void {
  rig.uniforms.uArmA.value = lerp(rig.uniforms.uArmA.value, 1.25, k);
  rig.pivot.rotation.y = lerp(rig.pivot.rotation.y, -0.35, k);
}

/** Coucou: bras levé qui s'agite. */
function wave(rig: StageRig, time: number, k: number): void {
  rig.uniforms.uArmA.value = lerp(rig.uniforms.uArmA.value, 1.5 + Math.sin(time * 9) * 0.3, k);
}

/** Un aboiement court toutes les `every` secondes, à partir de `from` (0..1). */
function barkAt(t: number, at: number): number {
  return bump(t, at, at + 0.35) + bump(t, at + 0.45, at + 0.75) * 0.8;
}

// ---------------------------------------------------------------- 1 · titre
/** Elles arrivent de la droite: la mascotte salue, le chien s'assoit à ses pieds et aboie une fois. */
function titleSet(): StageScript {
  let dog: Bouvier;
  let wouf: Sign;
  return {
    setup(rig) {
      studio(rig);
      dog = addDog(rig, 13, 1.6);
      wouf = bubble(rig.THREE, 'Wouf !');
      wouf.position.set(1.4, 0.9, 2);
      wouf.scale.setScalar(0.001);
      rig.scene.add(wouf);
    },
    update(rig, time, _dt, _beat, t) {
      stand(rig, 11, -0.5);
      rig.pivot.scale.setScalar(0.8);
      walkTo(rig, t, 0.2, 2.6, 11, 5.4);
      if (t > 2.6) rig.pivot.rotation.y = lerp(-0.5, -0.1, span(t, 2.6, 3.0));
      const loop = (t - 3) % 8;
      if (t > 3) wave(rig, time, bump(loop, 0, 2.2) > 0 ? 1 : 0);
      look(rig, t < 2.6 ? gaze(HAPPY, -1, 0) : HAPPY);

      const p = dog.pose;
      const arrive = span(t, 0.8, 3.4);
      dog.root.position.x = lerp(13, 2.4, arrive);
      dog.root.rotation.y = t < 3.4 ? -PI / 2 : lerp(-PI / 2, -0.35, span(t, 3.4, 3.8));
      p.trot = t > 0.8 && t < 3.4 ? 1 : 0;
      p.sit = span(t, 3.6, 4.1);
      p.wag = t > 3.4 ? 1 : 0.3;
      p.pant = t > 4 ? 1 : 0;
      // Il regarde la mascotte, puis le public, puis aboie.
      p.yaw = t > 4 ? (loop > 4 && loop < 6 ? 0.9 : 0) : 0;
      const b = t > 5 ? barkAt(loop, 2.5) : 0;
      p.bark = b;
      wouf.scale.setScalar(size(loop > 2.5 && loop < 3.6 && t > 5 ? 1 : 0));
      dog.update(time);
    },
  };
}

// ---------------------------------------------------------------- slides de texte: la mascotte et le chien écoutent
interface IdleOpts {
  dog?: 'sit' | 'lie';
  mascotX?: number;
  dogX?: number;
}

/** À chaque étape (nouvelle ligne de texte), la mascotte montre la carte et le chien remue la queue. */
function idleSet(o: IdleOpts): StageScript {
  let dog: Bouvier;
  const mx = o.mascotX ?? 5.6;
  const dx = o.dogX ?? 2.4;
  return {
    setup(rig) {
      studio(rig);
      dog = addDog(rig, dx, 1.6);
      dog.root.rotation.y = o.dog === 'lie' ? -0.5 : -0.3;
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, mx, -0.1);
      const point = beat > 0 ? bump(t, 0, 1.6) : 0;
      pointLeft(rig, ease(point * 1.6));
      // Respiration.
      rig.body.scale.y = 1 + Math.sin(time * 2) * 0.01;
      look(rig, beat > 0 && t < 1.6 ? gaze(HAPPY, -1.2, 0.2) : HAPPY);

      const p = dog.pose;
      p.sit = o.dog === 'lie' ? 0 : 1;
      p.lie = o.dog === 'lie' ? 1 : 0;
      p.wag = beat > 0 && t < 1.8 ? 1 : 0.25;
      p.pant = o.dog === 'lie' ? 0 : 0.8;
      // Il tourne la tête vers la carte quand elle la montre.
      p.yaw = beat > 0 && t < 1.8 ? -0.6 : 0.15 * Math.sin(time * 0.6);
      p.tilt = 0.15 * Math.sin(time * 0.4);
      p.bark = beat > 0 ? barkAt(t, 0.3) * 0.6 : 0;
      dog.update(time);
    },
  };
}

// ---------------------------------------------------------------- 4 · zone.js: elle vérifie toutes les boîtes
const BOXES_X = [0.6, 2.4, 4.2, 6.0];

function boxRow(rig: StageRig): { group: T.Group; flaps: T.Group[] }[] {
  return BOXES_X.map((x, i) => {
    const box = cardboardBox(rig.THREE, 1.4, 1.1, 1.2, 5 + i);
    box.group.position.set(x, FLOOR_Y, -1.6);
    box.group.rotation.y = (i - 1.5) * 0.06;
    openFlaps(box.flaps, 0);
    rig.scene.add(box.group);
    return box;
  });
}

/** Zone.js: elle court de boîte en boîte, regarde dans chacune, s'épuise. Le chien, couché, la suit des yeux. */
function zoneSet(): StageScript {
  const SCALE = 0.62;
  let boxes: ReturnType<typeof boxRow>;
  let dog: Bouvier;
  let sweat: ReturnType<typeof sweatDrops>;
  return {
    setup(rig) {
      studio(rig);
      boxes = boxRow(rig);
      dog = addDog(rig, 7.3, 0.8);
      dog.root.rotation.y = -0.9;
      sweat = sweatDrops(rig.THREE, rig.pivot);
    },
    update(rig, time) {
      stand(rig, 0, 0);
      rig.pivot.scale.setScalar(SCALE);
      rig.pivot.position.z = -0.3;
      // Aller-retour sans fin: 0 1 2 3 2 1 0 …
      const per = 1.15;
      const seg = Math.floor(time / per);
      const frac = time / per - seg;
      const idx = (n: number) => 3 - Math.abs(3 - (n % 6));
      const a = idx(seg);
      const b = idx(seg + 1);
      const k = clamp01(frac / 0.5);
      rig.pivot.position.x = lerp(BOXES_X[a], BOXES_X[b], ease(k));
      rig.pivot.position.y += walkCycle(rig, time, frac < 0.5 ? Math.sin(PI * k) * 1.3 : 0);
      rig.pivot.rotation.y = frac < 0.5 ? (b > a ? 0.6 : -0.6) : 0;
      boxes.forEach((bx, i) => openFlaps(bx.flaps, i === b && frac >= 0.5 ? bump(frac, 0.5, 1) : 0));
      if (frac >= 0.5) {
        const q = bump(frac, 0.5, 1);
        rig.body.rotation.x = q * 0.35;
        rig.uniforms.uArmB.value = 0.7 * q;
      }
      const tired = clamp01(time / 8);
      look(rig, tired > 0.5 ? STRAIN : TIRED);
      sweat.update(time > 2 ? time % 1.15 : -1, time > 2 ? 1 : 0, time);

      const p = dog.pose;
      p.lie = 1;
      p.yaw = -0.5 + clamp01(rig.pivot.position.x / 7) * 0.8;
      p.pitch = -0.1;
      p.wag = 0;
      // De temps en temps, il soupire (tête qui retombe).
      p.tilt = 0.2 * bump(time % 7, 5, 6.5);
      dog.update(time);
    },
  };
}

// ---------------------------------------------------------------- 5 · signaux: le chien aboie devant la bonne boîte
/**
 * Un drapeau vert sort d'une boîte (un signal a changé). Le chien se tourne et aboie;
 * la mascotte va directement à cette boîte, et seulement à celle-là.
 */
function signalsSet(): StageScript {
  const SCALE = 0.62;
  const ORDER = [2, 0, 3, 1];
  const CYCLE = 4.2;
  let boxes: ReturnType<typeof boxRow>;
  let flags: T.Group[];
  let dog: Bouvier;
  let wouf: Sign;
  let x = BOXES_X[1];
  let from = x;
  let lastCycle = -1;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      boxes = boxRow(rig);
      flags = boxes.map((b) => {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a48 }));
        pole.position.y = 0.6;
        const cloth = new THREE.Mesh(
          new THREE.PlaneGeometry(0.6, 0.38),
          new THREE.MeshStandardMaterial({ color: 0x4be3a0, side: THREE.DoubleSide, roughness: 0.8 }),
        );
        cloth.position.set(0.3, 1.0, 0);
        g.add(pole, cloth);
        g.position.set(b.group.position.x + 0.3, FLOOR_Y + 0.6, -1.6);
        g.scale.setScalar(0.001);
        shadows(g);
        rig.scene.add(g);
        return g;
      });
      dog = addDog(rig, 0.4, 2.2);
      wouf = bubble(THREE, 'Wouf !', 1.9, 1.0);
      wouf.scale.setScalar(0.001);
      rig.scene.add(wouf);
    },
    update(rig, time) {
      const n = Math.floor(time / CYCLE);
      const c = time - n * CYCLE;
      const target = ORDER[n % ORDER.length];
      if (n !== lastCycle) {
        from = x;
        lastCycle = n;
      }
      const tx = BOXES_X[target];
      // 0 – 0.6: le drapeau sort. 0.5 – 1.4: le chien aboie. 1.0 – 2.2: elle y va. 2.2 – 3.4: elle regarde. 3.4: le drapeau rentre.
      flags.forEach((f, i) => f.scale.setScalar(size(i === target ? pop(c / 0.5) * (1 - span(c, 3.4, 3.8)) : 0)));
      stand(rig, from, 0);
      rig.pivot.scale.setScalar(SCALE);
      rig.pivot.position.z = -0.3;
      walkTo(rig, c, 1.0, 2.2, from, tx);
      x = rig.pivot.position.x;
      rig.pivot.rotation.y = c > 1.0 && c < 2.2 ? Math.sign(tx - from) * 0.6 : 0;
      const peek = bump(c, 2.2, 3.4);
      rig.body.rotation.x = peek * 0.3;
      rig.uniforms.uArmB.value = 0.6 * peek;
      openFlaps(boxes[target].flaps, peek);
      look(rig, c < 2.2 ? gaze(HAPPY, Math.sign(tx - from) * 1.2, 0) : HAPPY);

      const p = dog.pose;
      p.sit = 1;
      p.pant = 0.6;
      // Il tourne la tête vers la boîte qui a bougé.
      const aim = Math.atan2(tx - 0.4, 3.8);
      p.yaw = lerp(0, aim, span(c, 0.3, 0.6)) * (1 - span(c, 3.4, 3.9));
      dog.root.rotation.y = 0.2;
      p.bark = barkAt(c, 0.6);
      p.wag = c > 0.5 && c < 2.5 ? 1 : 0.3;
      dog.update(time);
      const mouth = dog.mouth(new rig.THREE.Vector3());
      wouf.position.set(mouth.x + 0.4, mouth.y + 1.1, 2.6);
      wouf.scale.setScalar(size(c > 0.6 && c < 1.5 ? 0.85 : 0));
    },
  };
}

// ---------------------------------------------------------------- 8 · Angular 21: le chien emporte zone.js
/** Étape 1: le chien attrape la corde de la caisse « zone.js » et la tire hors du plateau. Elle dit au revoir. */
function zonelessSet(): StageScript {
  let crate: T.Group;
  let rope: T.Mesh;
  let dog: Bouvier;
  let start = NaN;
  const CRATE_X = 4.4;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      crate = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.85 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x7a5028, roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 1.5), wood);
      body.position.y = 0.75;
      crate.add(body);
      for (const y of [0.2, 1.3]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.18, 1.56), dark);
        slat.position.y = y;
        crate.add(slat);
      }
      const label = paperTag(THREE, 'zone.js', 1.5, 0.55, { mono: true });
      label.position.set(0, 0.78, 0.77);
      crate.add(label);
      crate.position.set(CRATE_X, FLOOR_Y, 0);
      shadows(crate);
      rig.scene.add(crate);
      rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd9c9a3 }));
      rope.castShadow = true;
      rig.scene.add(rope);
      dog = addDog(rig, 2.4, 1.4);
    },
    update(rig, time, _dt, beat) {
      if (beat === 0) start = NaN;
      else if (Number.isNaN(start)) start = time;
      const t = beat === 0 ? 0 : time - start;
      const p = dog.pose;
      Object.assign(p, { trot: 0, sit: 0, lie: 0, bark: 0, wag: 0.3, pant: 0.6, yaw: 0, pitch: 0, tilt: 0, paw: 0 });

      // 0 – 1.2: il va derrière la caisse. 1.2 – 1.6: il mord la corde. 1.6 – 5.4: il tire vers la droite. 6 – 8.5: il revient.
      let dogX = 2.4;
      let heading = -0.3;
      if (beat === 0) {
        p.sit = 1;
        p.yaw = 0.5;
        heading = 0.3;
      } else if (t < 1.2) {
        dogX = lerp(2.4, CRATE_X + 2.0, span(t, 0, 1.2));
        heading = PI / 2;
        p.trot = 1;
      } else if (t < 5.4) {
        heading = PI / 2;
        dogX = lerp(CRATE_X + 2.0, 14.5, span(t, 1.6, 5.4));
        p.trot = t > 1.6 ? 0.8 : 0;
        p.pitch = 0.2;
        p.wag = 1;
      } else if (t < 6) {
        dogX = 20;
      } else {
        dogX = lerp(12, 4.6, span(t, 6, 8.5));
        heading = t < 8.5 ? -PI / 2 : lerp(-PI / 2, -0.2, span(t, 8.5, 8.9));
        p.trot = t < 8.5 ? 1 : 0;
        p.sit = span(t, 8.8, 9.2);
        p.wag = 1;
        p.pant = 1;
        p.bark = t > 9.4 ? barkAt((t - 9.4) % 4, 0) : 0;
      }
      dog.root.position.x = dogX;
      dog.root.rotation.y = heading;
      dog.update(time);

      const dragging = beat > 0 && t > 1.2 && t < 5.6;
      const crateX = beat === 0 || t < 1.6 ? CRATE_X : t < 5.6 ? dogX - 2.2 : 30;
      crate.position.x = crateX;
      crate.rotation.z = dragging && t > 1.6 ? -0.04 + Math.sin(time * 18) * 0.02 : 0;
      rope.visible = dragging;
      if (dragging) {
        const mouth = dog.mouth(new rig.THREE.Vector3());
        stretchBetween(rig.THREE, rope, new rig.THREE.Vector3(crateX + 1.0, FLOOR_Y + 0.9, 0.4), mouth);
      }

      stand(rig, 0.9, 0.3);
      rig.pivot.position.z = -1;
      const bye = beat > 0 && t > 2 && t < 6 ? 1 : 0;
      wave(rig, time, bye);
      look(rig, gaze(HAPPY, 1.2, -0.2));
    },
  };
}

// ---------------------------------------------------------------- 9 · Angular 22: le chien appuie sur OnPush
/** Étape 1: le chien appuie sur le gros bouton, la pancarte « OnPush » descend. Étape 2: elle brandit « Eager ». */
function onPushSet(): StageScript {
  let button: T.Mesh;
  let banner: T.Group;
  let eager: Sign;
  let holder: ReturnType<typeof hand>;
  let dog: Bouvier;
  let pressAt = NaN;
  const BX = 2.6;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.9, 20), new THREE.MeshStandardMaterial({ color: 0x3a3442, roughness: 0.6 }));
      base.position.set(BX, FLOOR_Y + 0.45, 0.4);
      button = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.55, 0.35, 20),
        new THREE.MeshStandardMaterial({ color: 0xf11653, roughness: 0.35, emissive: 0x6a0020, emissiveIntensity: 0.3 }),
      );
      button.position.set(BX, FLOOR_Y + 1.05, 0.4);
      shadows(base);
      shadows(button);
      rig.scene.add(base, button);
      banner = new THREE.Group();
      const card = paperTag(THREE, 'OnPush', 3.2, 1.1, { color: '#fbf6ea', ink: '#c2185b' });
      card.castShadow = true;
      const strings = [-1.2, 1.2].map((x) => {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 6, 4), new THREE.MeshStandardMaterial({ color: 0x222222 }));
        s.position.set(x, 3.5, -0.01);
        return s;
      });
      banner.add(card, ...strings);
      banner.position.set(4.6, 9, -1.2);
      rig.scene.add(banner);
      dog = addDog(rig, 0.6, 1.4);
      eager = paperTag(THREE, 'Eager', 1.7, 0.7, { mono: true });
      eager.scale.setScalar(0.001);
    },
    update(rig, time, _dt, beat, t) {
      if (beat === 0) pressAt = NaN;
      else if (Number.isNaN(pressAt)) pressAt = time;
      const s = beat === 0 ? -1 : time - pressAt;
      const p = dog.pose;
      Object.assign(p, { trot: 0, sit: 1, lie: 0, bark: 0, wag: 0.4, pant: 0.7, yaw: 0, pitch: 0, tilt: 0, paw: 0 });
      dog.root.position.x = 0.6;
      dog.root.rotation.y = 0.5;
      if (s >= 0) {
        // Il s'approche, se dresse et pose la patte sur le bouton.
        dog.root.position.x = lerp(0.6, BX - 1.5, span(s, 0, 0.7));
        dog.root.rotation.y = lerp(0.5, PI / 2 - 0.3, span(s, 0, 0.7));
        p.trot = s < 0.7 ? 1 : 0;
        p.sit = s < 0.7 ? 0 : 1;
        p.paw = bump(s, 0.8, 1.9) > 0 ? 1 : 0;
        p.wag = s > 1.4 ? 1 : 0.4;
        p.bark = barkAt(s, 2.0);
      }
      dog.update(time);
      const pressed = s > 1.1 && s < 1.7 ? 1 : 0;
      button.position.y = FLOOR_Y + 1.05 - 0.2 * pressed;
      (button.material as T.MeshStandardMaterial).emissiveIntensity = s > 1.1 ? 0.9 : 0.3;
      banner.position.y = s < 1.3 ? 9 : lerp(9, 2.0, span(s, 1.3, 2.0)) + 0.15 * bump(s, 2.0, 2.4);
      banner.rotation.z = s > 1.3 ? Math.sin((s - 1.3) * 5) * 0.06 * Math.exp(-(s - 1.3)) : 0;

      stand(rig, 6.4, -0.2);
      rig.pivot.position.z = -0.5;
      if (!holder) {
        holder = hand(rig, 'B');
        holder.holder.add(eager);
        eager.position.set(0.2, 0.7, 0.2);
      }
      const showEager = beat >= 2 ? pop(t / 0.4) : 0;
      eager.scale.setScalar(size(showEager));
      rig.uniforms.uArmB.value = beat >= 2 ? lerp(0.1, 0.9, ease(t / 0.4)) : 0.1;
      holder.sync();
      look(rig, s > 1.1 ? HAPPY : gaze(HAPPY, -1, 0));
    },
  };
}

// ---------------------------------------------------------------- 10 · déjà tout en signaux: on se détend
function relaxSet(): StageScript {
  let dog: Bouvier;
  let zzz: Sign[];
  let holder: ReturnType<typeof hand>;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      sunglasses(rig, 0xf637e3);
      dog = addDog(rig, 2.0, 1.8);
      dog.root.rotation.y = -0.4;
      zzz = ['z', 'z', 'Z'].map((ch) => {
        const s = paperTag(THREE, ch, 0.45, 0.5, { color: '#d9ccff' });
        rig.scene.add(s);
        return s;
      });
    },
    update(rig, time) {
      stand(rig, 5.8, -0.15);
      if (!holder) {
        holder = hand(rig, 'B');
        const glass = cocktail(rig.THREE);
        glass.scale.setScalar(1.3);
        holder.holder.add(glass);
      }
      // Elle se balance doucement, verre à la main.
      rig.pivot.rotation.z = Math.sin(time * 1.4) * 0.05;
      rig.uniforms.uArmB.value = 0.55 + Math.sin(time * 1.4) * 0.05;
      rig.uniforms.uArmA.value = -0.05;
      holder.sync();
      look(rig, HAPPY);

      const p = dog.pose;
      p.lie = 1;
      p.sleep = 1;
      p.pitch = 0.25;
      p.tilt = 0.25;
      dog.update(time);
      // Il ronfle: les z montent et s'effacent l'un après l'autre.
      const head = dog.mouth(new rig.THREE.Vector3());
      zzz.forEach((z, i) => {
        const k = ((time * 0.45 + i / 3) % 1);
        z.position.set(head.x + 0.4 + k * 1.2, head.y + 0.8 + k * 1.6, 2.4);
        z.scale.setScalar(size(bump(k, 0, 1) * (0.7 + i * 0.25)));
        z.rotation.z = (i - 1) * 0.3;
      });
    },
  };
}

// ---------------------------------------------------------------- 11 · @Service(): le chien d'assistance
function serviceSet(): StageScript {
  let dog: Bouvier;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      dog = addDog(rig, 2.6, 1.6);
      // Harnais de chien d'assistance, avec son badge.
      const vest = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 3.0), new THREE.MeshStandardMaterial({ color: 0xe90464, roughness: 0.7 }));
      vest.position.set(0, 1.4, 1.9);
      vest.castShadow = true;
      const hips = dog.root.children[0];
      hips.add(vest);
      const badge = paperTag(THREE, '@Service()', 2.4, 0.8, { mono: true, color: '#fbf6ea', ink: '#8514f5' });
      badge.position.set(2.12, 1.4, 1.9);
      badge.rotation.y = PI / 2;
      hips.add(badge);
      const badgeL = badge.clone();
      badgeL.position.x = -2.12;
      badgeL.rotation.y = -PI / 2;
      hips.add(badgeL);
      dog.root.rotation.y = 1.0;
    },
    update(rig, time, _dt, beat, t) {
      stand(rig, 6.0, -0.25);
      // Elle tend la main vers le chien (fière), puis montre la carte à chaque étape.
      const point = beat > 0 ? bump(t, 0, 1.4) : 0;
      rig.uniforms.uArmB.value = 0.6 * (1 - point);
      pointLeft(rig, ease(point * 1.6));
      look(rig, gaze(HAPPY, -1.2, -0.3));
      const p = dog.pose;
      p.sit = 1;
      p.pant = 0.8;
      p.wag = 1;
      p.yaw = -0.7;
      p.pitch = -0.1;
      p.bark = beat > 0 ? barkAt(t, 0.3) * 0.7 : 0;
      dog.update(time);
    },
  };
}

// ---------------------------------------------------------------- 12 · HTTP: fetch
/** Elle lance la balle « fetch() », il court la chercher hors champ et la rapporte. En boucle. */
function fetchSet(): StageScript {
  let dog: Bouvier;
  let ball: T.Group;
  const CYCLE = 8;
  const HOME = 3.4;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      ball = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshStandardMaterial({ color: 0xd8f04a, roughness: 0.8 }));
      sphere.castShadow = true;
      const tag = paperTag(THREE, 'fetch()', 1.3, 0.45, { mono: true });
      tag.position.set(0, 0.62, 0);
      ball.add(sphere, tag);
      rig.scene.add(ball);
      dog = addDog(rig, HOME, 1.6);
    },
    update(rig, time) {
      const c = time % CYCLE;
      const { THREE } = rig;
      stand(rig, 1.4, 0.35);
      rig.pivot.position.z = -0.6;
      // 0 – 0.6: elle arme. 0.6 – 0.8: elle lance. La balle vole jusqu'à 1.8.
      const windup = span(c, 0, 0.6);
      const release = span(c, 0.6, 0.8);
      rig.uniforms.uArmB.value = c < 0.6 ? lerp(0.1, -0.9, windup) : c < 1.4 ? lerp(-0.9, 1.6, release) : lerp(1.6, 0.1, span(c, 1.4, 1.8));
      rig.body.rotation.x = c < 0.6 ? -0.1 * windup : 0.15 * bump(c, 0.6, 1.2);
      look(rig, c < 2 ? gaze(HAPPY, 1.4, 0.4) : c > 6 ? gaze(HAPPY, 1, -0.6) : HAPPY);

      const p = dog.pose;
      Object.assign(p, { trot: 0, sit: 0, lie: 0, bark: 0, wag: 0.6, pant: 0.8, yaw: 0, pitch: 0, tilt: 0, paw: 0 });
      let dx = HOME;
      let heading = 0.3;
      if (c < 0.9) {
        p.sit = 1;
        p.yaw = 0.3 + 0.6 * span(c, 0.6, 0.9);
        p.pitch = -0.2 * span(c, 0.6, 0.9);
      } else if (c < 2.6) {
        dx = lerp(HOME, 13, span(c, 0.9, 2.6));
        heading = PI / 2;
        p.trot = 1;
        p.wag = 1;
      } else if (c < 4) {
        dx = 20;
      } else if (c < 6.2) {
        dx = lerp(13, HOME, span(c, 4, 6.2));
        heading = -PI / 2;
        p.trot = 1;
        p.wag = 1;
      } else {
        heading = lerp(-PI / 2, 0.3, span(c, 6.2, 6.6));
        p.sit = span(c, 6.4, 6.8);
        p.wag = 1;
      }
      dog.root.position.x = dx;
      dog.root.rotation.y = heading;
      dog.update(time);

      // La balle: dans sa main, puis en vol, puis dans la gueule du chien, puis posée à ses pieds.
      const handAt = new THREE.Vector3(2.5, FLOOR_Y + 2.6, 0);
      if (c < 0.7) {
        ball.position.copy(handAt).add(new THREE.Vector3(-0.8 * windup, -0.4 * windup, 0));
      } else if (c < 1.8) {
        const k = (c - 0.7) / 1.1;
        ball.position.set(lerp(handAt.x, 13, k), handAt.y + 3.2 * Math.sin(PI * k * 0.8) - 1.5 * k, lerp(0, 1.2, k));
      } else if (c < 4) {
        ball.position.set(30, 0, 0);
      } else if (c < 6.6) {
        dog.mouth(ball.position);
      } else {
        const k = span(c, 6.6, 6.9);
        const mouth = dog.mouth(new THREE.Vector3());
        ball.position.set(mouth.x - 0.6 * k, lerp(mouth.y, FLOOR_Y + 0.32, k), mouth.z);
      }
    },
  };
}

// ---------------------------------------------------------------- 13 · le plan: un escalier en carton
/** Une marche par étape: elle saute d'une marche à l'autre, le chien suit juste derrière. */
function stairsSet(): StageScript {
  const STEPS = 5;
  const W = 1.45;
  const H = 0.55;
  const X0 = 0.4;
  const SCALE = 0.55;
  const top = (i: number) => (i < 0 ? 0 : (i + 1) * H);
  const cx = (i: number) => (i < 0 ? X0 - 0.4 : X0 + (i + 0.5) * W);
  let dog: Bouvier;
  let cur = 0;
  let fromStep = -1;
  let hopAt = -Infinity;
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      for (let i = 0; i < STEPS; i++) {
        const h = top(i);
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(W, h, 2.6),
          new THREE.MeshStandardMaterial({ map: kraftTexture(THREE, 30 + i), roughness: 0.9 }),
        );
        step.position.set(X0 + (i + 0.5) * W, FLOOR_Y + h / 2, -0.6);
        shadows(step);
        rig.scene.add(step);
        const num = paperTag(THREE, String(i + 1), 0.5, 0.5);
        num.position.set(X0 + (i + 0.5) * W, FLOOR_Y + h - 0.32, 0.71);
        rig.scene.add(num);
      }
      dog = addDog(rig, cx(-1) - 0.6, 1.2);
      dog.root.scale.setScalar(0.32);
    },
    update(rig, time, _dt, beat) {
      if (Math.min(beat, STEPS) !== cur) {
        fromStep = cur - 1;
        cur = Math.min(beat, STEPS);
        hopAt = time;
      }
      const k = clamp01((time - hopAt) / 0.6);
      const a = fromStep;
      const b = cur - 1;
      // Elle saute: arc au-dessus des marches, écrasement à l'atterrissage.
      const x = lerp(cx(a), cx(b), ease(k));
      const y = lerp(top(a), top(b), ease(k)) + Math.sin(PI * k) * 1.0 * (a === b ? 0 : 1);
      stand(rig, x, b >= a ? 0.4 : -0.4);
      if (k >= 1) rig.pivot.rotation.y = -0.1;
      rig.pivot.scale.setScalar(SCALE);
      rig.pivot.position.set(x, FLOOR_Y + y, -0.9);
      const squash = bump(k, 0.85, 1.15);
      rig.body.scale.set(1 + squash * 0.12, 1 - squash * 0.15, 1);
      rig.uniforms.uArmA.value = k < 1 ? 1.1 * Math.sin(PI * k) : b === STEPS - 1 ? 1.5 + Math.sin(time * 8) * 0.25 : -0.05;
      rig.uniforms.uArmB.value = k < 1 ? 0.9 * Math.sin(PI * k) : 0.1;
      look(rig, HAPPY);

      // Le chien, une demi-seconde plus tard, une marche derrière.
      const dk = clamp01((time - hopAt - 0.5) / 0.6);
      const da = a - 2;
      const db = b - 2;
      const dX = lerp(cx(da), cx(db), ease(dk)) - (db < 0 ? 0.6 : 0);
      const dY = lerp(top(da), top(db), ease(dk)) + Math.sin(PI * dk) * 0.6 * (da === db ? 0 : 1);
      dog.root.position.set(dX, FLOOR_Y + dY, -0.2);
      dog.root.rotation.y = dk < 1 ? PI / 2 - 0.4 : 0.6;
      const p = dog.pose;
      p.trot = dk > 0 && dk < 1 ? 1 : 0;
      p.sit = dk >= 1 ? 1 : 0;
      p.wag = 1;
      p.pant = 0.8;
      p.yaw = dk >= 1 ? 0.6 : 0;
      dog.update(time);
    },
  };
}

// ---------------------------------------------------------------- 16 · merci
/** Elle salue, le chien aboie, des confettis en papier tombent (image par image). */
function merciSet(): StageScript {
  let dog: Bouvier;
  let wouf: Sign;
  let confetti: T.InstancedMesh;
  const N = 90;
  const seeds: { x: number; z: number; speed: number; spin: number; phase: number }[] = [];
  return {
    setup(rig) {
      const { THREE } = rig;
      studio(rig);
      dog = addDog(rig, 2.2, 1.8);
      dog.root.rotation.y = -0.3;
      wouf = bubble(THREE, 'Wouf !');
      wouf.scale.setScalar(0.001);
      rig.scene.add(wouf);
      const rand = rng(99);
      confetti = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.18, 0.28),
        new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
        N,
      );
      const colors = [0xf11653, 0xf637e3, 0x8514f5, 0x4be3a0, 0xffd54a, 0xfbf6ea];
      const c = new THREE.Color();
      for (let i = 0; i < N; i++) {
        seeds.push({ x: -2 + rand() * 12, z: -2 + rand() * 4, speed: 0.8 + rand() * 0.9, spin: 1 + rand() * 4, phase: rand() * 10 });
        confetti.setColorAt(i, c.setHex(colors[i % colors.length]));
      }
      confetti.castShadow = true;
      rig.scene.add(confetti);
    },
    update(rig, time) {
      stand(rig, 5.6, -0.15);
      // Révérence toutes les 5 secondes.
      const bow = bump(time % 5, 0.5, 2.0);
      rig.body.rotation.x = 0.55 * bow;
      rig.uniforms.uArmA.value = bow > 0 ? 0.4 : 1.4 + Math.sin(time * 8) * 0.3;
      look(rig, HAPPY);
      const p = dog.pose;
      p.sit = 1;
      p.wag = 1;
      p.pant = 1;
      const c = time % 5;
      p.bark = barkAt(c, 2.4);
      dog.update(time);
      const mouth = dog.mouth(new rig.THREE.Vector3());
      wouf.position.set(mouth.x + 0.3, mouth.y + 1.2, 2.6);
      wouf.scale.setScalar(size(c > 2.4 && c < 3.4 ? 1 : 0));

      const m = new rig.THREE.Matrix4();
      const q = new rig.THREE.Quaternion();
      const e = new rig.THREE.Euler();
      const s = new rig.THREE.Vector3(1, 1, 1);
      const pos = new rig.THREE.Vector3();
      seeds.forEach((d, i) => {
        const fallH = 9.5;
        const y = 6 - (((time + d.phase) * d.speed) % fallH);
        pos.set(d.x + Math.sin(time * 1.5 + d.phase) * 0.4, y, d.z);
        e.set(time * d.spin, time * d.spin * 0.7, d.phase);
        q.setFromEuler(e);
        m.compose(pos, q, s);
        confetti.setMatrixAt(i, m);
      });
      confetti.instanceMatrix.needsUpdate = true;
    },
  };
}
