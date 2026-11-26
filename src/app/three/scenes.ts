import type * as T from 'three';

export type ThreeModule = typeof import('three');
export type Mode = 'zone' | 'signal';

export interface SceneHandle {
  update(time: number, delta: number): void;
  /** Coordonnées normalisées (-1..1). */
  click?(x: number, y: number): void;
  setMode?(mode: Mode): void;
  /** Mascotte qui réagit: humeur (zone.js = choquée, signaux = détendue) et compteur de re-rendus. */
  setMood?(mood: Mode, pulse: number): void;
  /** Slides « stage »: étape courante (→ fait avancer les étapes avant de changer de slide). */
  setBeat?(beat: number): void;
  /** Animation de sortie avant de quitter la slide; la promesse se résout quand elle est finie. */
  exit?(): Promise<void>;
  dispose(): void;
}

export interface SceneContext {
  THREE: ThreeModule;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Nombre de composants re-rendus depuis le début (scène « tree »). */
  onChecks?: (total: number) => void;
  /** « walk-in »: la mascotte arrive en marchant depuis la gauche (suite de la slide précédente). */
  entrance?: 'walk-in';
  /** Moments clés d'une animation, pour synchroniser la page (ex. « splash » quand le bloc tombe). */
  onCue?: (name: string) => void;
}

function label(THREE: ThreeModule, text: string, color = '#ecebff'): T.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 44px ui-monospace, Menlo, monospace';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 48);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(1.6, 0.6, 1);
  return sprite;
}

export function disposeAll(scene: T.Scene): void {
  scene.traverse((o) => {
    const m = o as T.Mesh;
    m.geometry?.dispose();
    const mat = m.material as T.Material | T.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
}

// ---------------------------------------------------------------- dog
/** Générateur pseudo-aléatoire déterministe: la tête est toujours la même. */
function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Une tête de bouvier des Flandres en low-poly.
 * Ce qui fait le bouvier: crâne carré, museau large, gros nez noir, sourcils broussailleux
 * qui cachent les yeux, moustache épaisse, grande barbe, petites oreilles repliées,
 * poil hirsute gris charbon et bringé.
 */
export function dogScene({ THREE, scene, camera }: SceneContext): SceneHandle {
  scene.add(new THREE.AmbientLight(0xffffff, 1.0));
  const key = new THREE.PointLight(0xfff1de, 120, 50);
  key.position.set(-3, 5, 9);
  const rim = new THREE.PointLight(0x8b9bff, 80, 40);
  rim.position.set(7, 2, -3);
  scene.add(key, rim);

  const { head, ears } = buildDogHead(THREE);
  head.position.set(4.4, 0.2, 0);
  head.scale.setScalar(0.8);
  scene.add(head);
  camera.position.set(0, 0, 10);

  // Poussière de paille derrière
  const count = 500;
  const pos = new Float32Array(count * 3);
  for (let n = 0; n < count; n++) {
    pos[n * 3] = (Math.random() - 0.5) * 24;
    pos[n * 3 + 1] = (Math.random() - 0.5) * 14;
    pos[n * 3 + 2] = -2 - Math.random() * 8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffb066, size: 0.05, transparent: true, opacity: 0.4 }));
  scene.add(dust);

  return {
    update(time) {
      head.rotation.y = -0.2 + Math.sin(time * 0.4) * 0.22;
      head.rotation.x = 0.05 + Math.sin(time * 0.3) * 0.05;
      head.position.y = 0.3 + Math.sin(time * 1.1) * 0.06;
      ears.forEach((e) => (e.rotation.x = 0.2 + Math.sin(time * 0.9 + (e.userData['side'] as number)) * 0.08));
      dust.rotation.z = time * 0.01;
    },
    dispose: () => disposeAll(scene),
  };
}

/** La tête de bouvier des Flandres low-poly (voir dogScene), réutilisable ailleurs. */
export function buildDogHead(THREE: ThreeModule): { head: T.Group; ears: T.Mesh[] } {
  const rand = rng(7);
  const r = (a: number, b: number) => a + (b - a) * rand();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const matte = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1 });
  const head = new THREE.Group();

  // Volumes de base (sous le poil): crâne, museau, mâchoire.
  const baseColor = matte(0x24252a);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 2.4), baseColor);
  skull.position.set(0, 0.2, -0.1);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 1.9), baseColor);
  muzzle.position.set(0, -0.35, 1.45);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1.5), baseColor);
  jaw.position.set(0, -1.05, 1.1);
  head.add(skull, muzzle, jaw);

  // Poil: des touffes coniques posées sur chaque zone, orientées dans le sens du pelage.
  const palette = [0x18181b, 0x202024, 0x2b2b30, 0x2b2b30, 0x3a3835, 0x4d463d, 0x6a5a47];
  const tuftGeo = new THREE.ConeGeometry(0.24, 1, 6);
  tuftGeo.translate(0, 0.5, 0);
  interface Zone {
    n: number;
    at: () => T.Vector3;
    dir: (p: T.Vector3) => T.Vector3;
    len: [number, number];
    thick?: number;
    colors?: number[];
  }
  const zones: Zone[] = [
    // dessus du crâne et nuque, poil dressé et en bataille
    { n: 200, len: [0.35, 0.75], at: () => V(r(-1.3, 1.3), r(0.9, 1.45), r(-1.2, 1.0)), dir: (p) => V(p.x * 0.5, 1, r(-0.9, 0.1)) },
    // côtés et nuque
    { n: 110, len: [0.5, 0.9], at: () => V((rand() < 0.5 ? -1 : 1) * 1.3, r(-0.4, 1.1), r(-1.2, 0.8)), dir: (p) => V(Math.sign(p.x) * 0.8, r(-0.9, -0.2), r(-0.7, 0.1)) },
    // sourcils broussailleux, vers l'avant, au-dessus des yeux
    { n: 80, len: [0.6, 1.0], thick: 1.3, colors: [0x5a5248, 0x6a5a47, 0x8a867f], at: () => V((rand() < 0.5 ? -1 : 1) * r(0.2, 1.05), r(0.75, 1.05), r(1.0, 1.25)), dir: (p) => V(Math.sign(p.x) * r(0.2, 0.7), r(0.1, 0.6), 1) },
    // moustache, de chaque côté du museau
    { n: 90, len: [0.8, 1.3], thick: 1.4, colors: [0x6a5a47, 0x7d7a76, 0x9a968f], at: () => V((rand() < 0.5 ? -1 : 1) * r(0.15, 0.85), r(-0.75, -0.15), r(1.9, 2.4)), dir: (p) => V(Math.sign(p.x) * r(0.2, 0.8), r(-1.0, -0.4), r(0.3, 0.8)) },
    // dessus du museau
    { n: 40, len: [0.4, 0.7], at: () => V(r(-0.8, 0.8), r(0.2, 0.3), r(1.0, 2.2)), dir: () => V(r(-0.3, 0.3), 0.3, 1) },
    // grande barbe, qui tombe
    { n: 170, len: [1.0, 1.8], thick: 1.5, colors: [0x6a5a47, 0x7d7a76, 0x9a968f, 0x3a3835], at: () => V(r(-1.0, 1.0), r(-1.5, -0.65), r(0.5, 2.1)), dir: () => V(r(-0.3, 0.3), -1, r(0.1, 0.5)) },
  ];
  const furMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 });
  const total = zones.reduce((s, z) => s + z.n, 0);
  const fur = new THREE.InstancedMesh(tuftGeo, furMat, total);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = V(0, 1, 0);
  const col = new THREE.Color();
  let i = 0;
  for (const z of zones) {
    for (let k = 0; k < z.n; k++) {
      const p = z.at();
      const d = z.dir(p).normalize();
      const len = r(z.len[0], z.len[1]);
      const w = (z.thick ?? 1) * r(0.8, 1.3);
      q.setFromUnitVectors(up, d);
      m4.compose(p, q, V(w, len, w));
      fur.setMatrixAt(i, m4);
      const c = z.colors ?? palette;
      fur.setColorAt(i, col.setHex(c[Math.floor(rand() * c.length)]));
      i++;
    }
  }
  head.add(fur);

  // Gros nez noir, bien carré.
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.25 }),
  );
  nose.scale.set(1.35, 0.95, 1);
  nose.position.set(0, 0.0, 2.45);
  head.add(nose);

  // Yeux: juste un éclat sous les sourcils.
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a0f08, emissive: 0x8a5420, roughness: 0.15 }),
    );
    eye.position.set(side * 0.62, 0.45, 1.5);
    head.add(eye);
  }

  // Petites oreilles repliées, hautes sur le crâne.
  const ears: T.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.1, 3), matte(0x1c1c20));
    ear.position.set(side * 1.25, 1.35, 0.1);
    ear.rotation.set(0.2, 0, side * -0.7);
    ear.userData['side'] = side;
    head.add(ear);
    ears.push(ear);
  }

  return { head, ears };
}

// ---------------------------------------------------------------- tree
interface TreeNode {
  mesh: T.Mesh;
  parent: number;
  glow: number;
  traversed: number;
}

export function treeScene({ THREE, scene, camera, onChecks }: SceneContext): SceneHandle {
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const light = new THREE.PointLight(0xffffff, 60, 40);
  light.position.set(4, 6, 8);
  scene.add(light);

  // Arbre: racine, 3 branches, 2 à 3 feuilles par branche.
  const defs: { p: number; x: number; y: number; z: number }[] = [{ p: -1, x: 0, y: 3, z: 0 }];
  for (let b = 0; b < 3; b++) {
    const bx = (b - 1) * 4;
    const branchIndex = defs.length;
    defs.push({ p: 0, x: bx, y: 1, z: (b % 2) * 1.5 - 0.75 });
    const leaves = b === 1 ? 3 : 2;
    for (let l = 0; l < leaves; l++) {
      defs.push({ p: branchIndex, x: bx + (l - (leaves - 1) / 2) * 1.8, y: -1.4, z: l * 0.6 - 0.6 });
    }
  }

  const geo = new THREE.SphereGeometry(0.42, 24, 24);
  const nodes: TreeNode[] = defs.map((d) => {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0x8a85a0, emissive: 0x000000, roughness: 0.45 }),
    );
    mesh.position.set(d.x, d.y, d.z);
    scene.add(mesh);
    return { mesh, parent: d.p, glow: 0, traversed: 0 };
  });

  const edgePts: T.Vector3[] = [];
  nodes.forEach((n) => {
    if (n.parent >= 0) edgePts.push(nodes[n.parent].mesh.position, n.mesh.position);
  });
  scene.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(edgePts),
      new THREE.LineBasicMaterial({ color: 0x5d5870 }),
    ),
  );

  camera.position.set(0, 1.6, 14);
  const leaves = nodes.map((_, i) => i).filter((i) => !nodes.some((n) => n.parent === i));
  const zoneColor = new THREE.Color(0x6f8cff);
  const signalColor = new THREE.Color(0x4be3a0);
  const dimSignal = new THREE.Color(0x1f7a52);

  let mode: Mode = 'zone';
  let checks = 0;
  let timer = 0;

  function fire(): void {
    if (mode === 'zone') {
      nodes.forEach((n) => (n.glow = 1));
      checks += nodes.length;
    } else {
      let i = leaves[Math.floor(Math.random() * leaves.length)];
      nodes[i].glow = 1;
      checks += 1;
      while (nodes[i].parent >= 0) {
        i = nodes[i].parent;
        nodes[i].traversed = 1;
      }
    }
    onChecks?.(checks);
  }

  return {
    setMode(m) {
      mode = m;
      checks = 0;
      onChecks?.(0);
    },
    update(time, dt) {
      timer += dt;
      if (timer > 1.4) {
        timer = 0;
        fire();
      }
      scene.rotation.y = Math.sin(time * 0.25) * 0.35;
      for (const n of nodes) {
        n.glow = Math.max(0, n.glow - dt * 1.6);
        n.traversed = Math.max(0, n.traversed - dt * 1.6);
        const mat = n.mesh.material as T.MeshStandardMaterial;
        const strong = mode === 'zone' ? zoneColor : signalColor;
        mat.emissive.copy(strong).multiplyScalar(n.glow);
        if (n.traversed > 0) mat.emissive.add(dimSignal.clone().multiplyScalar(n.traversed * 0.6));
        n.mesh.scale.setScalar(1 + n.glow * 0.25);
      }
    },
    dispose: () => disposeAll(scene),
  };
}

// ---------------------------------------------------------------- graph
interface GNode {
  name: string;
  kind: 'signal' | 'computed' | 'template';
  pos: [number, number, number];
  deps: string[];
}

const GRAPH: GNode[] = [
  { name: 'A', kind: 'signal', pos: [-5, 1.5, 0], deps: [] },
  { name: 'B', kind: 'signal', pos: [-5, -1.5, 0], deps: [] },
  { name: 'C', kind: 'computed', pos: [-1.5, 2.2, 0.5], deps: ['A'] },
  { name: 'D', kind: 'computed', pos: [-1.5, 0, -0.5], deps: ['A', 'B'] },
  { name: 'E', kind: 'computed', pos: [-1.5, -2.2, 0.5], deps: ['B'] },
  { name: 'vue', kind: 'template', pos: [3, 0, 0], deps: ['C', 'D', 'E'] },
];

export function graphScene({ THREE, scene, camera, onChecks }: SceneContext): SceneHandle {
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const light = new THREE.PointLight(0xffffff, 60, 40);
  light.position.set(0, 4, 8);
  scene.add(light);
  camera.position.set(0, 0, 12.5);

  const colors = { signal: 0x4be3a0, computed: 0xf637e3, template: 0xa45bff };
  const byName = new Map<string, { mesh: T.Mesh; node: GNode; glow: number; delay: number }>();

  for (const node of GRAPH) {
    const geometry =
      node.kind === 'signal'
        ? new THREE.BoxGeometry(0.9, 0.9, 0.9)
        : node.kind === 'computed'
          ? new THREE.OctahedronGeometry(0.6)
          : new THREE.SphereGeometry(0.7, 24, 24);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: colors[node.kind], emissive: 0x000000, roughness: 0.4 }),
    );
    mesh.position.set(...node.pos);
    mesh.userData['name'] = node.name;
    const text = label(THREE, node.name);
    text.position.set(0, 1.1, 0);
    mesh.add(text);
    scene.add(mesh);
    byName.set(node.name, { mesh, node, glow: 0, delay: -1 });
  }

  const pts: T.Vector3[] = [];
  for (const node of GRAPH)
    for (const d of node.deps) pts.push(byName.get(d)!.mesh.position, byName.get(node.name)!.mesh.position);
  scene.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x5d5870 }),
    ),
  );

  const raycaster = new THREE.Raycaster();
  let checks = 0;
  let auto = 0;
  let lastClick = -10;
  let clock = 0;

  /** Propage « sale » vers ceux qui dépendent (directement ou non) de la source. */
  function dirty(source: string): void {
    const reached = new Map<string, number>([[source, 0]]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of GRAPH) {
        if (reached.has(n.name)) continue;
        const depth = n.deps.filter((d) => reached.has(d)).map((d) => reached.get(d)!);
        if (depth.length) {
          reached.set(n.name, Math.min(...depth) + 1);
          changed = true;
        }
      }
    }
    for (const [name, depth] of reached) byName.get(name)!.delay = depth * 0.45;
    checks += reached.size;
    onChecks?.(checks);
  }

  return {
    click(x, y) {
      lastClick = clock;
      raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = raycaster.intersectObjects([...byName.values()].map((v) => v.mesh), false)[0];
      const name = hit?.object.userData['name'] as string | undefined;
      if (name && byName.get(name)!.node.kind === 'signal') dirty(name);
    },
    update(time, dt) {
      clock = time;
      if (time - lastClick > 4 && time - auto > 4) {
        auto = time;
        dirty(Math.random() > 0.5 ? 'A' : 'B');
      }
      scene.rotation.y = Math.sin(time * 0.3) * 0.2;
      for (const v of byName.values()) {
        if (v.delay >= 0) {
          v.delay -= dt;
          if (v.delay < 0) {
            v.glow = 1;
            v.delay = -1;
          }
        }
        v.glow = Math.max(0, v.glow - dt * 1.2);
        (v.mesh.material as T.MeshStandardMaterial).emissive
          .set(colors[v.node.kind])
          .multiplyScalar(v.glow * 0.9);
        v.mesh.scale.setScalar(1 + v.glow * 0.35);
        v.mesh.rotation.y += dt * 0.5;
      }
    },
    dispose: () => disposeAll(scene),
  };
}

// ---------------------------------------------------------------- mascot
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Couleurs par zone (index = octet de mascot-greeting.parts.bin). Les zones viennent des plis du
 * sculpt pleine résolution, et chaque zone a été décimée séparément: les bords restent nets.
 * [couleur de base, couleur vers le haut à gauche] pour reproduire le reflet magenta de l'image.
 */
export const MASCOT_COLORS: readonly (readonly [number, number])[] = [
  [0xff0a85, 0xd60aff], // 0 bouclier: rose vif → magenta
  [0xf7ecfb, 0xc9b2f2], // 1 visage: blanc → lavande
  [0xe8237a, 0xd21a9a], // 2 sourcils
  [0x0c0a10, 0x0c0a10], // 3 yeux
  [0x6e0620, 0x6e0620], // 4 bouche (intérieur)
  [0xe8102e, 0xe8102e], // 5 langue
  [0xf2e2f8, 0xcdb8f4], // 6 bras et jambes: blanc lavande
  [0xff1493, 0xe00aff], // 7 gants et chaussures
];

/**
 * La mascotte Angular (pose « greeting ») qui danse.
 * Le GLB (public/models) est une version décimée à 80k triangles des fichiers de public/mascot.
 * Pas de squelette dans le mesh: on « peint » des poids par zone (bras levé, bras baissé,
 * jambes) et un petit vertex shader fait pivoter / lever ces zones en rythme.
 * Coordonnées du modèle: Y en haut, pieds à y=0, hauteur ~162, face vers +Z.
 * Couleurs d'après public/mascot/colored-mascott.png.
 */
export function mascotScene(
  { THREE, scene, camera, entrance, onCue }: SceneContext,
  pose: 'dance' | 'think' | 'grandpa' | 'hammer' | 'react' | 'stage' = 'dance',
  script?: StageScript,
): SceneHandle {
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const key = new THREE.DirectionalLight(0xfff1de, 2.4);
  key.position.set(-3, 5, 9);
  const rim = new THREE.PointLight(0xa45bff, 90, 40);
  rim.position.set(9, 3, -3);
  scene.add(key, rim);
  camera.position.set(0, 0, 10);
  if (pose === 'react') camera.position.set(-0.3, -0.1, 11); // petite vue à côté du compteur: un peu de recul

  // Pivot aux pieds: la mascotte rebondit et se déhanche sans glisser.
  // « dance »: à droite du titre. « think »: à gauche, la question s'affiche à droite.
  const thinking = pose === 'think';
  const grandpa = pose === 'grandpa';
  const mechanic = pose === 'hammer';
  const reacting = pose === 'react';
  const staged = pose === 'stage' && !!script;
  const baseY = thinking || grandpa || mechanic || reacting || staged ? -3.1 : -2.9;
  const pivot = new THREE.Group();
  pivot.position.set(thinking ? -3.2 : grandpa ? 3.7 : mechanic ? HAMMER_X : reacting ? 0 : 4.6, baseY, 0);
  scene.add(pivot);
  const body = new THREE.Group();
  pivot.add(body);

  const uniforms = {
    uArmA: { value: 0 },
    uArmB: { value: 0 },
    uLegs: { value: new THREE.Vector2() },
    uPivotA: { value: new THREE.Vector2() },
    uPivotB: { value: new THREE.Vector2() },
    // Visage: sourcil G/D, œil G/D, bouche (+ langue). Centre et demi-taille de chaque zone,
    // puis la transformation courante: translation (x, y), échelle (z, w), rotation.
    uFC: { value: Array.from({ length: 5 }, () => new THREE.Vector2()) },
    uFR: { value: Array.from({ length: 5 }, () => new THREE.Vector2(1, 1)) },
    uFT: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 1, 1)) },
    uFA: { value: [0, 0, 0, 0, 0] },
    uFrontZ: { value: 30 },
  };
  const face = new Face(uniforms.uFT.value, uniforms.uFA.value);
  let props: GrandpaProps | undefined;
  let paint: (colors: readonly (readonly [number, number])[]) => void = () => undefined;
  let ready = false;
  let workshop: Workshop | undefined;
  // Réaction à l'arbre zone.js / signaux.
  const react = { mood: 'zone' as Mode, k: 1, pulse: 0, pulsed: false, at: -Infinity };
  const sweat = reacting ? sweatDrops(THREE, pivot) : undefined;
  let reactProps: ReactProps | undefined;
  // Sortie de la slide « marteau »: il lâche le marteau, sort un microscope, on plonge dedans.
  let probe: ProbeState | undefined;
  let lastDepth = 0;
  let mascotMesh: T.Mesh | undefined;
  // Slides « stage »: un script pilote la mascotte, étape par étape.
  let stageRig: StageRig | undefined;
  let stageBeat = 0;
  let beatAt = NaN;
  let shoulderB = { x: 0, y: 0 };
  let gripB = { x: 0, y: 0 };
  // Arrivée en marchant (slide « question » après le papy): départ juste hors champ à gauche.
  const walkIn = thinking && entrance === 'walk-in';
  let enterStart = NaN;
  let startX = 0;
  let thinkStart = walkIn ? NaN : 0;
  // Sortie de la slide « question »: il file à droite, le bloc JS tombe du ciel, il sort son marteau.
  let leave: { start: number; done: () => void; from?: LeaveFrom; tools?: Workshop; landed?: boolean } | undefined;
  // Sortie du papy: démarre au prochain update, se résout à la fin.
  let exit: { start: number; done: () => void; dropped: Set<string>; fall: Map<string, Fall> } | undefined;

  let disposed = false;
  (async () => {
    // Modèle chargé une seule fois pour toutes les scènes (la slide suivante l'a donc tout de suite).
    const base = await loadMascotBase(THREE);
    if (disposed || !base) return;
    const { partIds } = base;
    const geo = base.geo.clone();
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const height = box.max.y - box.min.y;
    const pos = geo.getAttribute('position');

    // Poids par zone, calculés dans les coordonnées d'origine. Les bords du bouclier sont
    // obliques, d'où les seuils qui dépendent de y. Le dégradé de 7 unités = l'articulation.
    const parts = new Float32Array(pos.count * 4);
    const featBox = Array.from({ length: 5 }, () => new THREE.Box2());
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const pid = partIds[Math.floor(i / 3)];
      const feat = pid === 2 ? (x < 0 ? 0 : 1) : pid === 3 ? (x < 0 ? 2 : 3) : pid === 4 || pid === 5 ? 4 : -1;
      if (feat >= 0) featBox[feat].expandByPoint(new THREE.Vector2(x, y));
      const edgeA = -55 - (y - 45) * 0.274;
      const edgeB = 52 + (y - 45) * 0.288;
      parts[i * 4] = smooth(edgeA - 2, edgeA - 9, x) * smooth(50, 56, y) * smooth(104, 98, y); // bras levé
      parts[i * 4 + 1] = smooth(edgeB + 2, edgeB + 9, x) * smooth(72, 66, y); // bras baissé
      const leg = smooth(19, 9, y);
      parts[i * 4 + 2] = x < 0 ? leg : 0; // jambe gauche (à l'écran)
      parts[i * 4 + 3] = x >= 0 ? leg : 0; // jambe droite
    }
    geo.setAttribute('aPart', new THREE.BufferAttribute(parts, 4));

    // Couleur par zone (toCreasedNormals dé-indexe: le sommet i appartient au triangle i/3).
    // Gardée en fonction: le papy redevient rose quand il se secoue.
    const colorAttr = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    geo.setAttribute('color', colorAttr);
    const c = new THREE.Color();
    const c2 = new THREE.Color();
    const ox = box.getCenter(new THREE.Vector3()).x;
    const oy = box.min.y;
    paint = (colorsFor) => {
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + ox; // coordonnées d'origine, même si la géométrie a été recentrée
        const y = pos.getY(i) + oy;
        const palette = colorsFor[partIds[Math.floor(i / 3)]] ?? colorsFor[0];
        const t = THREE.MathUtils.clamp(0.5 - x / 180 + (y - 80) / 160, 0, 1); // 1 = en haut à gauche
        c.setHex(palette[0]).lerp(c2.setHex(palette[1]), t).toArray(colorAttr.array as Float32Array, i * 3);
      }
      colorAttr.needsUpdate = true;
    };

    const center = box.getCenter(new THREE.Vector3());
    geo.translate(-center.x, -box.min.y, -center.z);
    // Épaules, dans les coordonnées recentrées.
    uniforms.uPivotA.value.set(-62 - center.x, 66 - box.min.y);
    uniforms.uPivotB.value.set(57 - center.x, 62 - box.min.y);
    // Zones du visage, recentrées; la demi-taille est un peu agrandie pour englober les bords.
    featBox.forEach((b, i) => {
      b.getCenter(uniforms.uFC.value[i]).add(new THREE.Vector2(-center.x, -box.min.y));
      b.getSize(uniforms.uFR.value[i]).multiplyScalar(0.56);
    });
    uniforms.uFrontZ.value = 30 - center.z;
    paint(grandpa ? GRANDPA_COLORS : MASCOT_COLORS);

    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aPart;
          uniform float uArmA;
          uniform float uArmB;
          uniform vec2 uLegs;
          uniform vec2 uPivotA;
          uniform vec2 uPivotB;
          uniform vec2 uFC[5];
          uniform vec2 uFR[5];
          uniform vec4 uFT[5];
          uniform float uFA[5];
          uniform float uFrontZ;
          mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          objectNormal.xy = rot(uArmA * aPart.x) * objectNormal.xy;
          objectNormal.xy = rot(uArmB * aPart.y) * objectNormal.xy;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Expressions: chaque trait bouge, le visage autour s'étire sur un anneau (pas de trou).
          // Le poids ne dépend que de la position: les sommets partagés entre zones bougent ensemble.
          if (transformed.z > uFrontZ) {
            for (int i = 0; i < 5; i++) {
              vec2 d = (transformed.xy - uFC[i]) / uFR[i];
              float t = clamp((length(d) - 1.0) / 0.55, 0.0, 1.0);
              float w = 1.0 - t * t * (3.0 - 2.0 * t);
              if (w > 0.0) {
                vec2 q = rot(uFA[i]) * ((transformed.xy - uFC[i]) * uFT[i].zw) + uFC[i] + uFT[i].xy;
                transformed.xy = mix(transformed.xy, q, w);
              }
            }
          }
          transformed.xy = uPivotA + rot(uArmA * aPart.x) * (transformed.xy - uPivotA);
          transformed.xy = uPivotB + rot(uArmB * aPart.y) * (transformed.xy - uPivotB);
          float lift = uLegs.x * aPart.z + uLegs.y * aPart.w;
          transformed.y += lift * 9.0;
          transformed.z += lift * 6.0;`,
        );
    };

    const mesh = new THREE.Mesh(geo, material);
    mesh.scale.setScalar(5.6 / height);
    body.add(mesh);
    if (grandpa) {
      // Accessoires dans les coordonnées d'origine du modèle, recalées comme la géométrie.
      props = grandpaProps(THREE);
      props.group.position.set(-center.x, -box.min.y, -center.z);
      mesh.add(props.group);
    }
    mascotMesh = mesh;
    shoulderB = { x: 57 - center.x, y: 62 - box.min.y };
    gripB = { x: 78 - center.x, y: 45 - box.min.y };
    if (reacting) {
      // Blancs des yeux (terreur), lunettes de soleil et cocktail (détente), en unités du modèle.
      reactProps = buildReactProps(THREE, mesh, material, {
        eyes: [uniforms.uFC.value[2], uniforms.uFC.value[3]],
        z: -center.z,
        shoulder: shoulderB,
        grip: gripB,
      });
    }
    if (mechanic) {
      // Marteau dans la main baissée: il tourne autour de l'épaule du même angle que le bras.
      workshop = buildWorkshop(THREE, scene, mesh, shoulderB, gripB);
    }
    if (staged && script) {
      const cx = center.x;
      const cy = box.min.y;
      const cz = center.z;
      stageRig = {
        THREE, scene, camera, pivot, body, mesh, material, uniforms, face, baseY,
        at: (x, y, z = 0) => new THREE.Vector3(x - cx, y - cy, z - cz),
        shoulderA: { x: -62 - cx, y: 66 - cy },
        gripA: { x: -86 - cx, y: 80 - cy },
        shoulderB,
        gripB,
        eyes: [uniforms.uFC.value[2], uniforms.uFC.value[3]],
        paint,
        cue: (name) => onCue?.(name),
        blink: 0,
      };
      script.setup(stageRig);
    }
    ready = true;
  })();

  const marks = thinking ? questionMarks(THREE, scene, pivot.position.x) : undefined;
  const shadow = thinking || grandpa || mechanic ? floorShadow(THREE, scene, pivot.position.x) : undefined;
  const banner = grandpa ? devdayBanner(THREE, scene, -3.9) : undefined;

  const bpm = 118;
  return {
    update(time, delta) {
      const blink = blinkAt(time);
      if (staged) {
        if (!stageRig || !script) return;
        if (Number.isNaN(beatAt)) beatAt = time;
        stageRig.blink = blink;
        script.update(stageRig, time, delta, stageBeat, time - beatAt);
        return;
      }
      if (thinking && leave) {
        if (Number.isNaN(leave.start)) {
          leave.start = time;
          leave.from = {
            x: pivot.position.x,
            turn: pivot.rotation.y,
            tilt: pivot.rotation.z,
            lean: body.rotation.x,
            armA: uniforms.uArmA.value,
            armB: uniforms.uArmB.value,
            marks: Number.isNaN(thinkStart) ? 0 : time - thinkStart,
          };
          // Le bloc, le clou et le marteau, construits là où la slide suivante les met:
          // on place la mascotte dans sa pose finale le temps de les calculer.
          const saved = { p: pivot.position.clone(), r: pivot.rotation.clone(), b: body.rotation.clone(), s: body.scale.clone() };
          pivot.position.set(HAMMER_X, baseY, 0);
          pivot.rotation.set(0, HAMMER_TURN, 0);
          body.rotation.set(0, 0, 0);
          body.scale.set(1, 1, 1);
          const tools = mascotMesh
            ? buildWorkshop(THREE, scene, mascotMesh, shoulderB, gripB)
            : undefined;
          pivot.position.copy(saved.p);
          pivot.rotation.copy(saved.r);
          body.rotation.copy(saved.b);
          body.scale.copy(saved.s);
          if (tools) {
            tools.hammer.scale.setScalar(0.001);
            tools.block.position.y = FLOOR_Y + DROP_HEIGHT;
            tools.block.visible = true;
          }
          leave.tools = tools;
        }
        const finished = leaveForHammer(time - leave.start, delta, leave, {
          pivot, body, uniforms, face, baseY, blink, repaint: () => undefined,
        }, (name) => onCue?.(name));
        marks?.update((leave.from?.marks ?? 0) + time - leave.start, Math.min((time - leave.start) / 0.45, 1));
        if (shadow) shadow.position.x = pivot.position.x;
        if (finished) {
          leave.done();
          leave = undefined;
        }
        return;
      }
      if (thinking) {
        if (walkIn && Number.isNaN(thinkStart)) {
          // Arrivée: même vitesse qu'à la sortie de la slide précédente, puis il ralentit et s'arrête.
          const halfWidth = 10 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
          if (!ready) {
            pivot.position.x = HANDOFF_X - 2 * halfWidth;
            if (shadow) shadow.position.x = pivot.position.x;
            return;
          }
          if (Number.isNaN(enterStart)) {
            enterStart = time;
            startX = HANDOFF_X - 2 * halfWidth;
          }
          const dist = -3.2 - startX;
          const dur = (2 * dist) / HANDOFF_SPEED;
          const s = Math.min((time - enterStart) / dur, 1);
          const fade = 1 - s;
          const half = Math.sin(Math.PI * (time - enterStart + HANDOFF_PHASE) * STEP_RATE);
          pivot.position.x = startX + dist * (1 - fade * fade);
          pivot.position.y = baseY + Math.abs(half) * 0.2 * fade;
          pivot.rotation.y = 0.72 - 0.42 * (1 - fade * fade);
          pivot.rotation.z = -half * 0.06 * fade;
          body.rotation.x = 0;
          body.scale.set(1, 1, 1);
          uniforms.uArmA.value = 0.2 + half * 0.35 * fade;
          uniforms.uArmB.value = 0.3 - half * 0.35 * fade;
          uniforms.uLegs.value.set(Math.max(0, half) * fade, Math.max(0, -half) * fade);
          face.set(NEUTRAL_FACE, blink);
          if (shadow) shadow.position.x = pivot.position.x;
          if (s >= 1) thinkStart = time;
          marks?.update(-1);
          return;
        }
        const local = time - thinkStart;
        const k = thinkPose(local);
        // Après une arrivée, on glisse de la pose de marche vers la réflexion.
        const blend = walkIn ? Math.min(local / 0.7, 1) ** 2 * (3 - 2 * Math.min(local / 0.7, 1)) : 1;
        const mix = (from: number, to: number) => from + (to - from) * blend;
        const [armA, scratch, armB, tilt, turn, lean, tap] = k.body;
        uniforms.uArmA.value = mix(0.2, armA) + Math.sin(time * 14) * 0.07 * scratch * blend * Math.max(0, Math.sin(time * 2.3)) ** 2;
        uniforms.uArmB.value = mix(0.3, armB) + Math.sin(time * 0.7) * 0.04;
        uniforms.uLegs.value.set(0, tap * blend * Math.max(0, Math.sin(time * 9)) * 0.3);
        pivot.position.x = -3.2;
        pivot.rotation.z = mix(0, tilt) + Math.sin(time * 0.6) * 0.015;
        pivot.rotation.y = mix(0.3, turn);
        body.rotation.x = mix(0, lean);
        pivot.position.y = baseY + Math.sin(time * 1.4) * 0.025;
        body.scale.set(1, 1, 1);
        face.set(blend < 1 ? lerpExpression(NEUTRAL_FACE, k.face, blend) : k.face, blink);
        if (shadow) shadow.position.x = pivot.position.x;
        marks?.update(local);
        return;
      }
      if (reacting) {
        if (react.pulsed) {
          react.pulsed = false;
          react.at = time;
        }
        reactPose(time, delta, react, { pivot, body, uniforms, face, baseY, blink, repaint: () => undefined }, reactProps);
        sweat?.update(time - react.at, react.k, time);
        return;
      }
      if (mechanic && probe && workshop) {
        if (Number.isNaN(probe.start)) {
          probe.start = time;
          probe.from = { armA: uniforms.uArmA.value, armB: uniforms.uArmB.value, depth: lastDepth };
        }
        const finished = microscopeExit(THREE, scene, camera, time - probe.start, delta, probe, workshop, {
          pivot, body, uniforms, face, baseY, blink, repaint: () => undefined,
        });
        if (finished) {
          probe.done();
          probe = undefined;
        }
        return;
      }
      if (mechanic) {
        // Trois petits coups, on arme, BONK, le clou ressort (boing), on recommence.
        const k = hammerPose(time, workshop?.contact);
        lastDepth = k.depth;
        uniforms.uArmA.value = k.armA;
        uniforms.uArmB.value = k.armB;
        uniforms.uLegs.value.set(0, 0);
        pivot.rotation.set(0, HAMMER_TURN, 0);
        body.scale.set(1 + k.squash * 0.5, 1 - k.squash, 1 + k.squash * 0.5);
        face.set(k.face, blink * (1 - k.impact));
        workshop?.update(time, delta, k);
        return;
      }
      if (grandpa && exit) {
        if (Number.isNaN(exit.start)) exit.start = time;
        const finished = grandpaExit(THREE, scene, time - exit.start, delta, exit, props, {
          pivot, body, uniforms, face, baseY, blink,
          repaint: () => paint(MASCOT_COLORS),
        });
        if (shadow) shadow.position.x = pivot.position.x;
        banner?.update(time);
        if (finished) {
          exit.done();
          exit = undefined;
          pivot.visible = false;
        }
        return;
      }
      if (grandpa) {
        // Papy: voûté, hoche la tête, montre la bannière d'un geste lent; l'autre main tient la canne.
        uniforms.uArmA.value = -0.12 + Math.sin(time * 2.1) * 0.2;
        uniforms.uArmB.value = 0;
        uniforms.uLegs.value.set(0, 0);
        pivot.rotation.y = -0.38 + Math.sin(time * 0.3) * 0.06;
        pivot.rotation.z = Math.sin(time * 0.5) * 0.025;
        pivot.position.x = 3.7 + Math.sin(time * 23) * 0.004; // léger tremblement
        pivot.position.y = baseY;
        body.rotation.x = 0.1 + Math.sin(time * 0.8) * 0.03;
        body.scale.set(1, 1, 1);
        face.set(GRANDPA_FACE, blink * 0.8);
        banner?.update(time);
        return;
      }
      face.set(NEUTRAL_FACE, blink);
      const beat = (time * bpm) / 60;
      const half = Math.sin(Math.PI * beat); // une alternance par temps
      const hop = Math.abs(half);

      // Rebond sur chaque temps, écrasement à l'atterrissage.
      pivot.position.y = baseY + hop * 0.22;
      body.scale.set(1 + (1 - hop) * 0.05, 1 - (1 - hop) * 0.07, 1 + (1 - hop) * 0.05);
      // Déhanché gauche-droite et rotation lente sur la mesure.
      pivot.rotation.z = half * 0.1;
      pivot.rotation.y = -0.25 + Math.sin((Math.PI * beat) / 4) * 0.45;

      // Bras levé: il « pompe » deux fois par temps. Bras baissé: il monte et descend.
      uniforms.uArmA.value = Math.sin(2 * Math.PI * beat) * 0.35;
      uniforms.uArmB.value = 0.6 + half * 0.6;
      // Pas chassé: une jambe puis l'autre.
      uniforms.uLegs.value.set(Math.max(0, half), Math.max(0, -half));
    },
    setBeat(n) {
      if (n === stageBeat) return;
      stageBeat = n;
      beatAt = NaN; // le temps de l'étape repart au prochain update
    },
    setMood(mood, pulse) {
      if (pulse > react.pulse) react.pulsed = true; // un nouveau re-rendu: elle réagit
      react.pulse = pulse;
      react.mood = mood;
    },
    exit: grandpa
      ? () =>
          new Promise<void>((done) => {
            if (!props) return done(); // modèle pas encore chargé: on passe directement
            exit = { start: NaN, done, dropped: new Set(), fall: new Map() };
          })
      : thinking
        ? () =>
            new Promise<void>((done) => {
              if (!mascotMesh) return done();
              leave = { start: NaN, done };
            })
        : mechanic
          ? () =>
              new Promise<void>((done) => {
                if (!workshop) return done();
                probe = { start: NaN, done };
              })
          : undefined,
    dispose: () => {
      disposed = true;
      exit?.done();
      leave?.done();
      probe?.done();
      disposeAll(scene);
    },
  };
}

/** Un « ? » en volume: un tube le long du crochet, deux bouts arrondis et un point. */
export function questionMarkMesh(THREE: ThreeModule, material: T.Material): T.Group {
  const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  const curve = new THREE.CatmullRomCurve3([
    V(-0.42, 0.4), V(-0.32, 0.7), V(0, 0.84), V(0.33, 0.72), V(0.43, 0.45),
    V(0.3, 0.2), V(0.06, 0.03), V(0, -0.18), V(0, -0.34),
  ]);
  const r = 0.11;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, r, 14, false), material));
  for (const p of [curve.getPoint(0), curve.getPoint(1), V(0, -0.66)]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(p.y < -0.5 ? r * 1.35 : r, 18, 12), material);
    ball.position.copy(p);
    g.add(ball);
  }
  return g;
}

/**
 * Des « ? » qui flottent autour de la tête de la mascotte.
 * Ils apparaissent l'un après l'autre puis ondulent sans jamais tourner le dos au public.
 */
export function questionMarks(THREE: ThreeModule, scene: T.Scene, x0: number): { update(time: number, away?: number): void } {
  const colors = [0xff0a85, 0xd60aff, 0xf2e2f8, 0x7c2bf0, 0xff4fa8];
  const materials = colors.map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.18 }),
  );
  // Position autour de la mascotte (x relatif), échelle, phase.
  const layout: [number, number, number, number][] = [
    [-1.9, 3.3, 0.95, 0.0],
    [1.4, 3.6, 1.25, 1.3],
    [3.4, 1.9, 0.8, 2.1],
    [-3.3, 1.4, 0.7, 3.4],
    [0.1, 4.25, 0.6, 4.4],
  ];
  const items = layout.map(([x, y, s, phase], i) => {
    const g = questionMarkMesh(THREE, materials[i % materials.length]);
    g.position.set(x0 + x, y - 0.6, -0.6 - (i % 2) * 0.8);
    g.scale.setScalar(0.001);
    scene.add(g);
    return { g, y: y - 0.6, s, phase, delay: 0.4 + i * 0.45 };
  });


  return {
    update(time, away = 0) {
      for (const it of items) {
        // Apparition avec un léger rebond (easeOutBack), puis flottement; `away` 0..1 les fait disparaître.
        const t = THREE.MathUtils.clamp((time - it.delay) / 0.6, 0, 1);
        const pop = t === 0 ? 0.001 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
        const out = Math.min(Math.max(away * 1.6 - (it.delay - 0.4) * 0.35, 0), 1);
        it.g.scale.setScalar(Math.max(it.s * pop * (1 - out) * (1 + 0.6 * Math.sin(Math.PI * out)), 0.001));
        it.g.position.y = it.y + Math.sin(time * 1.1 + it.phase) * 0.15;
        it.g.rotation.y = Math.sin(time * 0.8 + it.phase) * 0.55;
        it.g.rotation.z = Math.sin(time * 0.6 + it.phase * 1.7) * 0.18;
      }
    },
  };
}

// ---------------------------------------------------------------- mascot: expressions
/** Transformation d'un trait du visage: [tx, ty, sx, sy, rotation], unités du modèle (~162 de haut). */
export type Feature = readonly [number, number, number, number, number];
/** Sourcil G, sourcil D, œil G, œil D, bouche. */
export type Expression = readonly [Feature, Feature, Feature, Feature, Feature];

export const ID: Feature = [0, 0, 1, 1, 0];
export const NEUTRAL_FACE: Expression = [ID, ID, ID, ID, ID];

/** Applique une expression (et le clignement) aux uniforms du shader. */
export class Face {
  constructor(
    private readonly t: { set(x: number, y: number, z: number, w: number): unknown }[],
    private readonly a: number[],
  ) {}
  set(e: Expression, blink: number): void {
    e.forEach(([tx, ty, sx, sy, r], i) => {
      this.t[i].set(tx, ty, sx, i === 2 || i === 3 ? sy * (1 - 0.9 * blink) : sy);
      this.a[i] = r;
    });
  }
}

/** 0..1: un clignement rapide toutes les ~3,4 s, avec parfois un double clignement. */
export function blinkAt(time: number): number {
  const period = 3.4;
  const t = time % period;
  const one = (x: number) => Math.max(0, 1 - Math.abs(x) / 0.08);
  return Math.max(one(t - 0.1), Math.floor(time / period) % 3 === 2 ? one(t - 0.32) : 0);
}

interface ThinkKey {
  /** [bras levé, grattement 0..1, bras baissé, inclinaison, rotation, penché avant/arrière, tape du pied 0..1] */
  body: readonly number[];
  face: Expression;
}

/**
 * Trois temps de réflexion, en boucle:
 * A. il se gratte la tête, les yeux en l'air, un sourcil levé, bouche « hmm » de côté;
 * B. il se tourne vers les « ? », les yeux vers eux, tape du pied, bouche en « o »;
 * C. il se penche de l'autre côté, plisse les yeux, fronce les sourcils, moue pincée.
 */
const THINK_KEYS: readonly ThinkKey[] = [
  {
    body: [-0.55, 1, 0.15, 0.1, 0.15, -0.05, 0],
    face: [[0, 2.2, 1, 1, 0.12], [0, -0.6, 1, 1, -0.12], [-1.3, 1.6, 1, 1, 0], [-1.3, 1.6, 1, 1, 0], [3, 0.5, 0.6, 0.5, 0.14]],
  },
  {
    body: [-0.42, 0, 0.3, -0.03, 0.5, -0.02, 1],
    face: [[0, -0.5, 1, 1, 0.1], [0, 2.2, 1, 1, -0.1], [1.4, 1.4, 1, 1, 0], [1.4, 1.4, 1, 1, 0], [0.5, -0.3, 0.5, 0.8, 0]],
  },
  {
    body: [-0.6, 0.6, 0.1, 0.13, 0.25, 0.04, 0],
    face: [[0.8, -0.8, 1, 1, -0.25], [-0.8, -0.8, 1, 1, 0.25], [0, 0.3, 1, 0.55, 0], [0, 0.3, 1, 0.55, 0], [-2.5, 0.5, 0.62, 0.45, -0.12]],
  },
];
/** Durée de chaque temps (tenue + transition), en secondes. */
const THINK_HOLD = 2.6;
const THINK_MOVE = 0.8;

function thinkPose(time: number): ThinkKey {
  const step = THINK_HOLD + THINK_MOVE;
  const loop = time % (step * THINK_KEYS.length);
  const i = Math.floor(loop / step);
  const from = THINK_KEYS[i];
  const to = THINK_KEYS[(i + 1) % THINK_KEYS.length];
  const x = Math.min(Math.max((loop - i * step - THINK_HOLD) / THINK_MOVE, 0), 1);
  const k = x * x * (3 - 2 * x);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return {
    body: from.body.map((v, j) => lerp(v, to.body[j])),
    face: from.face.map((f, j) => f.map((v, n) => lerp(v, to.face[j][n])) as unknown as Feature) as unknown as Expression,
  };
}

/** Ombre douce au sol sous la mascotte: un disque avec un dégradé radial. */
export function floorShadow(THREE: ThreeModule, scene: T.Scene, x0: number): T.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 2.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x0, -3.12, 0);
  scene.add(shadow);
  return shadow;
}

// ---------------------------------------------------------------- mascot: papy (DevDay 2025)
/** Comme MASCOT_COLORS, avec des sourcils blancs. */
const GRANDPA_COLORS: readonly (readonly [number, number])[] = MASCOT_COLORS.map((c, i) =>
  i === 2 ? ([0xf3f0ea, 0xd9d3c9] as const) : c,
);
/** Yeux mi-clos, sourcils tombants (bienveillant). La bouche est sous la moustache. */
export const GRANDPA_FACE: Expression = [
  [0, 0.6, 1, 1, 0.16],
  [0, 0.6, 1, 1, -0.16],
  [0, -0.4, 1, 0.6, 0],
  [0, -0.4, 1, 0.6, 0],
  ID,
];

/**
 * Lunettes rondes dorées, grosse moustache blanche et canne, en unités du modèle
 * (repère des fichiers OBJ: y en haut, pieds à 0, visage vers +z).
 */
interface GrandpaProps {
  group: T.Group;
  /** Moustache, pivot au centre (elle s'envole pendant la secousse). */
  mustache: T.Group;
  /** Canne, pivot au bout posé au sol (elle bascule quand il la lâche). */
  cane: T.Group;
  /** Lunettes, pivot au milieu du pont (elles s'envolent aussi). */
  glasses: T.Group;
}

function grandpaProps(THREE: ThreeModule): GrandpaProps {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.8, roughness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2, depthWrite: false });
  const tube = (pts: [number, number, number][], r: number, mat: T.Material) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10), mat);

  // Lunettes: le visage est bombé, chaque verre suit la pente du panneau.
  // Groupe centré sur le pont (0, 64, 52): ses enfants sont donnés relativement à ce point.
  const glasses = new THREE.Group();
  glasses.position.set(0, 64, 52);
  g.add(glasses);
  const rel = (p: [number, number, number]): [number, number, number] => [p[0], p[1] - 64, p[2] - 52];
  for (const side of [-1, 1]) {
    const lens = new THREE.Group();
    lens.position.set(side * 16.9, 63.2 - 64, 52.2 - 52);
    lens.rotation.y = side * 0.58;
    lens.add(new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.75, 12, 48), gold));
    lens.add(new THREE.Mesh(new THREE.CircleGeometry(7.2, 40), glass));
    glasses.add(lens);
    // Branche vers le bord du bouclier.
    glasses.add(tube([rel([side * 23, 64, 48.4]), rel([side * 31, 66, 40]), rel([side * 38, 67, 31])], 0.6, gold));
  }
  glasses.add(tube([rel([-10.7, 64.5, 56.2]), rel([0, 66.5, 58]), rel([10.7, 64.5, 56.2])], 0.7, gold)); // pont

  // Moustache: deux touffes de boules blanches, tombantes vers l'extérieur, qui cachent la bouche.
  const hair = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.95 });
  const mustache = new THREE.Group();
  mustache.position.set(0, 53, 56);
  g.add(mustache);
  const puff = new THREE.SphereGeometry(1, 20, 14);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const x = 1.5 + k * 2.4;
      const r = 5.2 - k * 0.45;
      const ball = new THREE.Mesh(puff, hair);
      ball.position.set(side * x, 0.6 - 0.017 * x * x, 0.5 - 0.03 * x * x);
      ball.scale.set(r * 1.2, r * 1.0, r * 0.8);
      ball.rotation.z = side * -0.2;
      mustache.add(ball);
    }
  }

  // Canne en bois, tenue dans la main baissée (gant vers x≈80, y≈44), crosse au-dessus de la main.
  // Le groupe est placé au bout de la canne (86, 0, 3): tout est relatif à ce point.
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.6 });
  const cane = new THREE.Group();
  cane.position.set(86, 0, 3);
  g.add(cane);
  cane.add(tube([[0, 0.8, 0], [-3.5, 26, -1], [-6.5, 51, -2]], 1.8, wood));
  const crook = new THREE.Mesh(new THREE.TorusGeometry(4.6, 1.8, 12, 32, Math.PI), wood);
  crook.position.set(-1.9, 51, -2);
  cane.add(crook);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 16), new THREE.MeshStandardMaterial({ color: 0x1c1a1f, roughness: 0.8 }));
  tip.position.set(0, 1.2, 0);
  cane.add(tip);
  return { group: g, mustache, cane, glasses };
}

/** Bannière en tissu « DevDay 2025 · Mons » entre deux mâts, qui ondule. */
function devdayBanner(THREE: ThreeModule, scene: T.Scene, cx: number): { update(time: number): void } {
  const w = 6.6;
  const h = 2.27;
  const top = 2.6;
  const floor = -3.1;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 352;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f7efe0';
    ctx.fillRect(0, 0, 1024, 352);
    const band = ctx.createLinearGradient(0, 0, 1024, 0);
    band.addColorStop(0, '#f11653');
    band.addColorStop(0.35, '#e90464');
    band.addColorStop(0.7, '#c42be8');
    band.addColorStop(1, '#7702ff');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 1024, 26);
    ctx.fillRect(0, 326, 1024, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 150px Dosis, system-ui, sans-serif';
    ctx.fillStyle = band;
    ctx.fillText('DevDay 2025', 512, 148);
    ctx.font = '600 62px Dosis, system-ui, sans-serif';
    ctx.fillStyle = '#3b3550';
    ctx.fillText('Mons', 512, 262);
    ctx.fillStyle = '#e90464';
    ctx.fillRect(282, 258, 140, 8);
    ctx.fillRect(602, 258, 140, 8);
    tex.needsUpdate = true;
  };
  draw();
  // La police web peut arriver après le premier dessin.
  document.fonts?.load('700 150px Dosis').then(draw, () => undefined);

  const geo = new THREE.PlaneGeometry(w, h, 48, 12);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }));
  cloth.position.set(cx, top - h / 2, -1.2);
  cloth.rotation.y = 0.12;
  scene.add(cloth);

  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a24a, metalness: 0.7, roughness: 0.3 });
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.06);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, top + 0.25 - floor, 14), wood);
    post.position.set(x, (top + 0.25 + floor) / 2, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), brass);
    knob.position.set(x, top + 0.3, 0);
    const pole = new THREE.Group();
    pole.add(post, knob);
    pole.position.copy(cloth.position).setY(0);
    pole.rotation.y = cloth.rotation.y;
    scene.add(pole);
  }

  const pos = geo.getAttribute('position');
  const rest = Float32Array.from(pos.array as Float32Array);
  return {
    update(time) {
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3];
        const y = rest[i * 3 + 1];
        const pin = Math.sin(Math.PI * (x / w + 0.5)); // accroché aux deux mâts
        const z = pin * (Math.sin(x * 1.5 - time * 2.1) * 0.09 + Math.sin(x * 0.7 + y * 1.3 - time * 1.3) * 0.05);
        pos.setXYZ(i, x, y - pin * 0.06 * (1 - (y + h / 2) / h), z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// ---------------------------------------------------------------- mascot: le papy se secoue et s'en va
interface Fall {
  /** Vitesse verticale / horizontale (unités du monde par seconde) et rotation (rad/s). */
  vy: number;
  vx: number;
  spin: number;
  /** Écart entre la position du groupe et son point le plus bas, mesuré au décrochage. */
  bottom: number;
  resting: boolean;
}

interface ExitRig {
  pivot: T.Group;
  body: T.Group;
  uniforms: { uArmA: { value: number }; uArmB: { value: number }; uLegs: { value: T.Vector2 } };
  face: Face;
  baseY: number;
  blink: number;
  /** Repeint la mascotte avec ses couleurs normales (sourcils roses). */
  repaint: () => void;
}

export const SURPRISED: Expression = [[0, 2.4, 1, 1, 0.1], [0, 2.4, 1, 1, -0.1], [0, 0.6, 1.1, 1.15, 0], [0, 0.6, 1.1, 1.15, 0], ID];
export const SQUEEZED: Expression = [[0, -1, 1, 1, -0.2], [0, -1, 1, 1, 0.2], [0, 0, 1.1, 0.12, 0], [0, 0, 1.1, 0.12, 0], ID];

/** Durées des temps de la sortie, en secondes. */
const EXIT = { crouch: 0.3, shake: 1.2, recover: 0.5, walk: 0.9 };
/**
 * Passage de relais avec la slide suivante: la sortie s'arrête quand la mascotte est en x = HANDOFF_X
 * (au bord droit), à la vitesse HANDOFF_SPEED. La slide suivante la fait repartir du même point de
 * l'écran décalé d'une largeur (la « caméra » a glissé d'un écran), à la même vitesse et au même pas.
 */
const HANDOFF_X = 6.6;
const HANDOFF_FROM = 3.7;
const HANDOFF_SPEED = (2 * (HANDOFF_X - HANDOFF_FROM)) / EXIT.walk;
export const STEP_RATE = 4.2;
const HANDOFF_PHASE = EXIT.walk;
export const FLOOR_Y = -3.1;
export const GRAVITY = -16;

/**
 * Le papy se secoue comme un chien mouillé: il lâche sa canne, la moustache s'envole, puis il
 * se redresse (sans moustache: on revoit son sourire) et sort à droite en sautillant.
 * Retourne true quand la sortie est finie.
 */
function grandpaExit(
  THREE: ThreeModule,
  scene: T.Scene,
  t: number,
  delta: number,
  state: { dropped: Set<string>; fall: Map<string, Fall>; repainted?: boolean },
  props: GrandpaProps | undefined,
  rig: ExitRig,
): boolean {
  const { pivot, body, uniforms, face, baseY, blink, repaint } = rig;
  const tShake = EXIT.crouch;
  const tRecover = tShake + EXIT.shake;
  const tWalk = tRecover + EXIT.recover;
  const tEnd = tWalk + EXIT.walk;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

  // Décroche un accessoire: il quitte la mascotte et vit dans la scène (transformation monde conservée).
  const drop = (name: 'cane' | 'mustache' | 'glasses', vx: number, vy: number, spin: number) => {
    const obj = props?.[name];
    if (!obj || state.dropped.has(name)) return;
    state.dropped.add(name);
    scene.attach(obj);
    const box = new THREE.Box3().setFromObject(obj);
    state.fall.set(name, { vx, vy, spin, bottom: obj.position.y - box.min.y, resting: false });
  };

  if (t < tShake) {
    // Il se tasse, surpris.
    const k = ease(clamp01(t / tShake));
    body.scale.set(1 + 0.06 * k, 1 - 0.1 * k, 1 + 0.06 * k);
    body.rotation.x = 0.1 * (1 - k);
    face.set(SURPRISED, 0);
    uniforms.uArmA.value = -0.12;
    uniforms.uArmB.value = 0;
  } else if (t < tRecover) {
    // La secousse: rapide, qui s'amortit; bras qui battent, yeux plissés.
    const u = (t - tShake) / EXIT.shake;
    const env = Math.sin(Math.PI * Math.min(u * 1.6, 1)) * (1 - 0.6 * u) + 0.15 * (1 - u);
    const w = 2 * Math.PI * 8.5 * (t - tShake);
    pivot.rotation.z = Math.sin(w) * 0.24 * env;
    pivot.rotation.y = -0.38 + Math.sin(w * 0.5) * 0.18 * env;
    pivot.position.y = baseY + Math.abs(Math.sin(w)) * 0.08 * env;
    body.scale.set(1, 1 + Math.sin(w * 2) * 0.03 * env, 1);
    body.rotation.x = 0;
    uniforms.uArmA.value = Math.sin(w + 1) * 0.55 * env;
    uniforms.uArmB.value = 0.5 + Math.sin(w) * 0.5 * env;
    face.set(SQUEEZED, 0);
    if (u > 0.05) drop('cane', 0, 0, 0);
    if (u > 0.32) drop('mustache', -1.6, 3.2, 7);
    if (u > 0.55) drop('glasses', 1.1, 2.6, -6);
  } else if (t < tWalk) {
    // Il s'arrête net, se redresse (plus voûté du tout), redevient rose et sourit.
    if (!state.repainted) {
      state.repainted = true;
      repaint();
    }
    const k = ease(clamp01((t - tRecover) / EXIT.recover));
    pivot.rotation.z = 0;
    pivot.rotation.y = -0.38 + 0.6 * k;
    pivot.position.y = baseY + Math.sin(Math.PI * k) * 0.25;
    body.scale.set(1, 1, 1);
    body.rotation.x = -0.05 * Math.sin(Math.PI * k);
    uniforms.uArmA.value = 0.2 * k;
    uniforms.uArmB.value = 0.3 * k;
    face.set(NEUTRAL_FACE, blink);
  } else {
    // Sortie à droite en sautillant, de plus en plus vite, jusqu'au relais avec la slide suivante.
    const u = clamp01((t - tWalk) / EXIT.walk);
    const steps = (t - tWalk) * STEP_RATE;
    const half = Math.sin(Math.PI * steps);
    pivot.position.x = HANDOFF_FROM + u * u * (HANDOFF_X - HANDOFF_FROM);
    pivot.position.y = baseY + Math.abs(half) * 0.2;
    pivot.rotation.y = 0.22 + 0.5 * ease(clamp01(u * 3));
    pivot.rotation.z = -half * 0.06;
    uniforms.uArmA.value = 0.2 + half * 0.35;
    uniforms.uArmB.value = 0.3 - half * 0.35;
    uniforms.uLegs.value.set(Math.max(0, half), Math.max(0, -half));
    face.set(NEUTRAL_FACE, blink);
  }

  // Ce qui tombe: chute avec rebond (moustache), bascule autour du bout (canne).
  const dt = Math.min(delta, 0.05);
  for (const name of ['mustache', 'glasses'] as const) {
    const f = state.fall.get(name);
    if (!f || !props || f.resting) continue;
    const m = props[name];
    f.vy += GRAVITY * dt;
    m.position.x += f.vx * dt;
    m.position.y += f.vy * dt;
    m.rotation.z += f.spin * dt;
    if (m.position.y - f.bottom <= FLOOR_Y) {
      m.position.y = FLOOR_Y + f.bottom;
      f.vy *= -0.35;
      f.vx *= 0.5;
      f.spin *= 0.3;
      if (Math.abs(f.vy) < 0.6) {
        f.resting = true;
        m.rotation.z = Math.round(m.rotation.z / Math.PI) * Math.PI; // posé à plat
      }
    }
  }
  const cane = state.fall.get('cane');
  if (cane && props && !cane.resting) {
    // Pendule inversé autour du bout: elle penche vers l'extérieur, de plus en plus vite.
    cane.spin += (2.4 + Math.abs(cane.spin) * 0.5) * dt * 3.2;
    cane.vx += cane.spin * dt; // vx sert d'angle cumulé
    const limit = Math.PI / 2 - 0.08;
    if (cane.vx >= limit) {
      cane.vx = limit;
      cane.spin *= -0.3;
      if (Math.abs(cane.spin) < 0.4) cane.resting = true;
    }
    const c = props.cane;
    c.userData['q0'] ??= c.quaternion.clone();
    c.quaternion
      .copy(c.userData['q0'] as T.Quaternion)
      .premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.25, 0, -1).normalize(), cane.vx));
  }

  return t >= tEnd;
}

export function lerpExpression(a: Expression, b: Expression, k: number): Expression {
  return a.map((f, i) => f.map((v, j) => v + (b[i][j] - v) * k)) as unknown as Expression;
}

// ---------------------------------------------------------------- mascot: chargement partagé
interface MascotBase {
  /** Géométrie avec normales « pliées » (non indexée), dans les coordonnées d'origine. */
  geo: T.BufferGeometry;
  /** Zone de chaque triangle (mascot-greeting.parts.bin). */
  partIds: Uint8Array;
}
let mascotBase: Promise<MascotBase | undefined> | undefined;

/** Charge et prépare le modèle une seule fois; chaque scène en clone la géométrie. */
function loadMascotBase(THREE: ThreeModule): Promise<MascotBase | undefined> {
  mascotBase ??= (async () => {
    const [{ GLTFLoader }, { toCreasedNormals }] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/utils/BufferGeometryUtils.js'),
    ]);
    // `parts.bin`: un octet par triangle (même ordre que le GLB) = la zone à colorier.
    const [gltf, partIds] = await Promise.all([
      new GLTFLoader().loadAsync('/models/mascot-greeting.glb'),
      fetch('/models/mascot-greeting.parts.bin').then(async (r) => new Uint8Array(await r.arrayBuffer())),
    ]);
    let source: T.BufferGeometry | undefined;
    gltf.scene.traverse((o) => {
      if (!source && (o as T.Mesh).isMesh) source = (o as T.Mesh).geometry;
    });
    if (!source) return undefined;
    // Arêtes vives sur le bouclier, membres lisses.
    const geo = toCreasedNormals(source, Math.PI / 6);
    source.dispose();
    void THREE; // même module three pour toutes les scènes
    return { geo, partIds };
  })().catch((err: unknown) => {
    mascotBase = undefined; // on retentera à la prochaine scène
    throw err;
  });
  return mascotBase;
}

// ---------------------------------------------------------------- mascot: le marteau sur JavaScript
/** Durées d'un cycle: petits coups, armé, frappe, rebond, pause (le clou ressort au milieu). */
const HAMMER = { tap: 0.38, taps: 3, windup: 0.45, strike: 0.12, rebound: 0.25, rest: 1.2 };
const HAMMER_CYCLE = HAMMER.tap * HAMMER.taps + HAMMER.windup + HAMMER.strike + HAMMER.rebound + HAMMER.rest;
/** Angle du bras baissé quand la tête du marteau touche le clou (manche presque horizontal). */
const HAMMER_CONTACT = 0.9;
const HAMMER_WINDUP = 1.55;
/** Longueur du clou qui dépasse (monde), et enfoncement par petit coup / après la frappe. */
const NAIL = 0.35;
const TAP_DEPTH = 0.06;
const BONK_DEPTH = 0.14;

export const FOCUSED: Expression = [
  [0.6, -0.8, 1, 1, -0.22],
  [-0.6, -0.8, 1, 1, 0.22],
  [1.2, -0.4, 1, 0.62, 0],
  [1.2, -0.4, 1, 0.62, 0],
  [2.5, 0.2, 0.6, 0.5, 0.15],
];
export const BONK: Expression = [
  [0, 2.4, 1, 1, 0.1],
  [0, 2.4, 1, 1, -0.1],
  [0.6, 0.6, 1.1, 1.2, 0],
  [0.6, 0.6, 1.1, 1.2, 0],
  [0.5, -0.3, 0.55, 0.85, 0],
];

interface HammerPose {
  armA: number;
  armB: number;
  /** Enfoncement du clou (monde); négatif = il ressort plus que d'habitude (rebond du boing). */
  depth: number;
  /** Dernier impact: secondes écoulées, force (petit coup ≈ 0.35, frappe = 1) et numéro unique. */
  since: number;
  strength: number;
  hit: number;
  /** 0..1: surprise juste après la grosse frappe. */
  impact: number;
  squash: number;
  face: Expression;
}

/** Angle de contact selon l'enfoncement: plus le clou est enfoncé, plus le marteau descend. */
type Contact = (depth: number) => number;

function hammerPose(time: number, contact: Contact = () => HAMMER_CONTACT): HammerPose {
  const ease = (x: number) => x * x * (3 - 2 * x);
  const cycle = Math.floor(time / HAMMER_CYCLE);
  const t = time - cycle * HAMMER_CYCLE;
  const tWind = HAMMER.tap * HAMMER.taps;
  const tStrike = tWind + HAMMER.windup;
  const tHit = tStrike + HAMMER.strike;
  const tRest = tHit + HAMMER.rebound;
  const tBoing = tRest + HAMMER.rest * 0.4;
  const bonkDepth = HAMMER.taps * TAP_DEPTH + BONK_DEPTH;

  let armB: number;
  let armA = -0.05 + Math.sin(time * 1.3) * 0.03;
  let depth: number;
  if (t < tWind) {
    // Petit coup: on lève un peu, on retombe sur le clou (qui s'enfonce à chaque fois).
    // Les derniers 15 % du coup, la tête pousse le clou: les deux descendent ensemble.
    const i = Math.min(Math.floor(t / HAMMER.tap), HAMMER.taps - 1);
    const frac = t / HAMMER.tap - i;
    depth = (i + Math.min(Math.max((frac - 0.85) / 0.15, 0), 1)) * TAP_DEPTH;
    const lift = Math.sin(Math.PI * Math.min(frac / 0.85, 1));
    armB = contact(depth) + 0.3 * lift;
  } else if (t < tStrike) {
    depth = HAMMER.taps * TAP_DEPTH;
    const k = ease((t - tWind) / HAMMER.windup);
    armB = contact(depth) + (HAMMER_WINDUP - contact(depth)) * k;
    armA = -0.05 - 0.25 * k; // l'autre bras équilibre
  } else if (t < tHit) {
    depth = HAMMER.taps * TAP_DEPTH;
    const k = (t - tStrike) / HAMMER.strike;
    armB = HAMMER_WINDUP - (HAMMER_WINDUP - contact(bonkDepth)) * k * k;
    armA = -0.3;
  } else {
    depth = bonkDepth;
    const k = Math.min((t - tHit) / HAMMER.rebound, 1);
    armB = contact(bonkDepth) + Math.sin(Math.PI * k) * 0.12;
    armA = -0.3 + 0.25 * k;
    if (t >= tBoing) {
      // Boing: le clou ressort d'un coup, avec un petit rebond élastique.
      const b = t - tBoing;
      depth = bonkDepth * Math.exp(-b * 7) * Math.cos(b * 16);
      armB = contact(0) + Math.min(b * 2, 1) * 0.15 * Math.exp(-b * 2); // il recule la main, surpris
    }
  }

  // Dernier impact: un des petits coups, ou la frappe (de ce cycle ou du précédent).
  const impacts = [...Array.from({ length: HAMMER.taps }, (_, i) => [(i + 1) * HAMMER.tap, 0.35]), [tHit, 1]] as const;
  let since = Infinity;
  let strength = 0;
  let hit = -1;
  impacts.forEach(([at, force], i) => {
    if (t >= at && t - at < since) {
      since = t - at;
      strength = force;
      hit = cycle * 10 + i;
    }
  });
  if (hit < 0 && cycle > 0) {
    since = t + HAMMER_CYCLE - tHit;
    strength = 1;
    hit = (cycle - 1) * 10 + HAMMER.taps;
  }
  const bonk = strength === 1 && since < 0.9 ? Math.exp(-since * 3.5) : 0;
  const squash = since < 0.4 ? 0.05 * strength * Math.exp(-since * 9) * Math.cos(since * 30) : 0;
  return { armA, armB, depth, since, strength, hit, impact: bonk, squash, face: lerpExpression(FOCUSED, BONK, bonk) };
}

interface Workshop {
  /** Angle du bras pour que le marteau touche la tête du clou, selon l'enfoncement. */
  contact: Contact;
  /** Bloc (pivot au sol), marteau (dans la main) et ombre du bloc: pour l'entrée en scène. */
  block: T.Group;
  hammer: T.Group;
  blockShadow: T.Mesh;
  /** Bras rigide (tourne avec le bras baissé) et point de la main, pour tenir d'autres objets. */
  arm: T.Group;
  hand: T.Object3D;
  /** Hauteur (monde) du dessus du bloc. */
  blockTop: number;
  update(time: number, delta: number, pose: HammerPose): void;
}

/**
 * Le marteau (attaché au bras), le bloc « JS » avec son clou sur le dessus, et les étincelles.
 * `shoulder` et `grip`: épaule et prise en main, dans les coordonnées recentrées du modèle.
 */
function buildWorkshop(
  THREE: ThreeModule,
  scene: T.Scene,
  mascot: T.Mesh,
  shoulder: { x: number; y: number },
  grip: { x: number; y: number },
): Workshop {
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c7d1, metalness: 0.85, roughness: 0.28 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0xe90464, roughness: 0.7 });

  // Bras « rigide »: même pivot et même angle que la rotation du bras dans le shader.
  const arm = new THREE.Group();
  arm.position.set(shoulder.x, shoulder.y, 0);
  mascot.add(arm);
  // Le marteau, en unités du modèle: manche le long de +x depuis la main, tête en x = 30.
  const hammer = new THREE.Group();
  hammer.position.set(grip.x - shoulder.x, grip.y - shoulder.y, 3);
  hammer.rotation.z = -0.7; // dans le prolongement de l'avant-bras
  arm.add(hammer);
  const hand = new THREE.Object3D();
  hand.position.copy(hammer.position);
  arm.add(hand);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 34, 14), wood);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 12;
  const grip3d = new THREE.Mesh(new THREE.CapsuleGeometry(2.9, 11, 6, 12), rubber);
  grip3d.rotation.z = Math.PI / 2;
  grip3d.position.x = 1;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 13, 20), steel); // axe le long de y
  head.position.set(30, -1.5, 0);
  const face3d = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.5, 2, 20), steel); // face de frappe, en bas
  face3d.position.set(30, -8, 0);
  const claw = new THREE.Mesh(new THREE.BoxGeometry(4.2, 9, 3.2), steel); // arrache-clou, en haut, recourbé
  claw.position.set(28.5, 8.5, 0);
  claw.rotation.z = 0.45;
  hammer.add(handle, grip3d, head, face3d, claw);
  const strikeFace = new THREE.Object3D();
  strikeFace.position.set(30, -9, 0);
  hammer.add(strikeFace);

  // Où arrive la face de frappe au contact? Le clou y est planté, le bloc juste en dessous.
  const shoulderWorld = new THREE.Vector3();
  arm.rotation.z = HAMMER_CONTACT;
  scene.updateMatrixWorld(true);
  const at = strikeFace.getWorldPosition(new THREE.Vector3());
  arm.getWorldPosition(shoulderWorld);
  // Petit angle en plus = la face descend de (distance horizontale à l'épaule) × angle.
  const reach = Math.max(at.x - shoulderWorld.x, 0.5);
  const contact: Contact = (depth) => HAMMER_CONTACT - depth / reach;

  const top = at.y - NAIL;
  const size = Math.min(Math.max(top - FLOOR_Y, 1.4), 2.6);
  const depth = 1;
  const block = new THREE.Group(); // pivot au sol, au milieu: le bloc tangue sur sa base
  block.position.set(at.x + 0.45, FLOOR_Y, at.z);
  scene.add(block);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f7df1e';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#111111';
    ctx.font = '700 250px Dosis, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('JS', 478, 470);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('700 250px Dosis').then(draw, () => undefined);
  const side = new THREE.MeshStandardMaterial({ color: 0xd9c21a, roughness: 0.55 });
  const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, depth), [side, side, side, side, front, side]);
  cube.position.y = size / 2;
  block.add(cube);

  // Le clou: tige + tête plate, planté dans le dessus du bloc, sous la face du marteau.
  const nail = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, NAIL + 0.4, 10), steel);
  shaft.position.y = (NAIL - 0.4) / 2;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 18), steel);
  cap.position.y = NAIL;
  nail.add(shaft, cap);
  nail.position.set(at.x - block.position.x, size, 0);
  block.add(nail);
  const blockShadow = floorShadow(THREE, scene, block.position.x);
  blockShadow.scale.set(0.6, 1, 1);

  // Étincelles à chaque coup (plus nombreuses à la grosse frappe).
  const count = 46;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffc94d,
    size: 0.09,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Points(geo, sparkMat);
  scene.add(sparks);
  let lastHit = -1;
  let live = count;
  const capWorld = new THREE.Vector3();

  return {
    contact,
    block,
    hammer,
    blockShadow,
    arm,
    hand,
    blockTop: FLOOR_Y + size,
    update(_time, delta, k) {
      arm.rotation.z = k.armB;
      nail.position.y = size - Math.min(k.depth, NAIL - 0.03);
      // Le bloc tangue et s'écrase un peu après chaque coup.
      const s = k.since;
      const f = k.strength;
      block.rotation.z = s < 1.2 ? -0.07 * f * Math.exp(-s * 4) * Math.sin(s * 24) : 0;
      const squash = s < 0.5 ? 0.06 * f * Math.exp(-s * 10) * Math.cos(s * 36) : 0;
      block.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);

      if (k.hit !== lastHit && s < 0.2) {
        lastHit = k.hit;
        live = Math.round(count * (f === 1 ? 1 : 0.25));
        cap.getWorldPosition(capWorld);
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI;
          const sp = (1.2 + Math.random() * 3) * (0.5 + f * 0.5);
          pos.set(i < live ? [capWorld.x, capWorld.y + 0.04, capWorld.z + 0.1] : [0, -99, 0], i * 3);
          vel.set([Math.cos(a) * sp, Math.sin(a) * sp + 1, (Math.random() - 0.3) * 1.5], i * 3);
        }
      }
      const dt = Math.min(delta, 0.05);
      if (s < 0.8) {
        for (let i = 0; i < live; i++) {
          vel[i * 3 + 1] -= 12 * dt;
          pos[i * 3] += vel[i * 3] * dt;
          pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
          pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        }
        geo.getAttribute('position').needsUpdate = true;
      }
      sparkMat.opacity = s < 0.8 ? 1 - s / 0.8 : 0;
    },
  };
}

// ---------------------------------------------------------------- mascot: de la question au marteau
/** Pose de la slide « marteau »: la sortie de la slide « question » s'y arrête exactement. */
const HAMMER_X = 1.8;
const HAMMER_TURN = 0.08;
/** Hauteur de départ du bloc JS au-dessus du sol (hors champ). */
const DROP_HEIGHT = 8.5;
/** Temps forts de la sortie, en secondes. */
const LEAVE = { idea: 0.35, walkEnd: 1.5, faceFront: 1.8, dropStart: 1.0, land: 1.8, hammerIn: 2.05, end: 2.7 };

interface LeaveFrom {
  x: number;
  turn: number;
  tilt: number;
  lean: number;
  armA: number;
  armB: number;
  /** Temps local de l'animation des « ? » au moment du départ. */
  marks: number;
}

export const IDEA: Expression = [[0, 2.6, 1, 1, 0.08], [0, 2.6, 1, 1, -0.08], [1, 1, 1.1, 1.2, 0], [1, 1, 1.1, 1.2, 0], [0.5, -0.3, 0.55, 0.85, 0]];

/**
 * La mascotte a une idée, file à droite jusqu'à sa place sur la slide suivante, le bloc JS tombe
 * du ciel (cue « splash »: le texte de la question éclate), il sursaute puis sort son marteau.
 * La pose finale est celle de la slide « marteau » au temps 0. Retourne true quand c'est fini.
 */
function leaveForHammer(
  t: number,
  delta: number,
  state: { from?: LeaveFrom; tools?: Workshop; landed?: boolean },
  rig: ExitRig,
  cue: (name: string) => void,
): boolean {
  const { pivot, body, uniforms, face, baseY, blink } = rig;
  const from = state.from!;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

  // Déplacement: ralenti au départ et à l'arrivée, petits sauts entre les deux.
  const w = clamp01((t - LEAVE.idea * 0.6) / (LEAVE.walkEnd - LEAVE.idea * 0.6));
  const walking = t > LEAVE.idea * 0.6 && t < LEAVE.walkEnd;
  const step = Math.sin(Math.PI * (t - LEAVE.idea * 0.6) * STEP_RATE);
  const gait = walking ? Math.sin(Math.PI * w) : 0;
  pivot.position.x = lerp(from.x, HAMMER_X, ease(w));
  pivot.position.y = baseY + Math.abs(step) * 0.2 * gait;
  const settle = ease(clamp01(t / 0.35)); // on quitte la pose de réflexion
  const front = ease(clamp01((t - LEAVE.walkEnd) / (LEAVE.faceFront - LEAVE.walkEnd)));
  pivot.rotation.y = lerp(lerp(from.turn, 0.6, settle), HAMMER_TURN, front);
  pivot.rotation.z = lerp(from.tilt, 0, settle) - step * 0.06 * gait;
  body.rotation.x = lerp(from.lean, 0, settle);

  // Bras: balancier pendant la marche, puis le marteau arrive dans la main baissée.
  const grab = ease(clamp01((t - LEAVE.hammerIn) / (LEAVE.end - 0.15 - LEAVE.hammerIn)));
  uniforms.uArmA.value = lerp(lerp(from.armA, 0.2 + step * 0.35 * gait, settle), -0.05, grab);
  uniforms.uArmB.value = lerp(lerp(from.armB, 0.3 - step * 0.35 * gait, settle), HAMMER_CONTACT, grab);
  uniforms.uLegs.value.set(Math.max(0, step) * gait, Math.max(0, -step) * gait);

  // Le bloc tombe (accélération constante) et atterrit à LEAVE.land.
  const tools = state.tools;
  const since = t - LEAVE.land;
  if (tools) {
    const fall = clamp01((t - LEAVE.dropStart) / (LEAVE.land - LEAVE.dropStart));
    tools.block.position.y = FLOOR_Y + DROP_HEIGHT * (1 - fall * fall);
    const h = clamp01(1 - (tools.block.position.y - FLOOR_Y) / DROP_HEIGHT);
    tools.blockShadow.scale.set(0.6 * (0.3 + 0.7 * h), 1, 0.3 + 0.7 * h);
    if (since >= 0 && !state.landed) {
      state.landed = true;
      cue('splash');
    }
    // Le marteau apparaît dans la main avec un rebond élastique.
    const pop = clamp01((t - LEAVE.hammerIn) / 0.4);
    const elastic = pop === 0 ? 0.001 : 1 - Math.exp(-pop * 6) * Math.cos(pop * 12);
    tools.hammer.scale.setScalar(Math.max(elastic, 0.001));
    tools.update(t, delta, {
      armA: uniforms.uArmA.value,
      armB: uniforms.uArmB.value,
      depth: 0,
      since: since >= 0 ? since : Infinity,
      strength: 1,
      hit: since >= 0 ? 1 : -1,
      impact: 0,
      squash: 0,
      face: FOCUSED,
    });
  }

  // Visage: « ! » au départ, sourire en marchant, sursaut quand le bloc tombe, puis concentré.
  const startle = since >= 0 ? Math.exp(-since * 4) : 0;
  const landSquash = since >= 0 && since < 0.4 ? 0.06 * Math.exp(-since * 9) * Math.cos(since * 30) : 0;
  body.scale.set(1 + landSquash * 0.5, 1 - landSquash, 1 + landSquash * 0.5);
  const idea = clamp01(1 - (t - LEAVE.idea) / 0.3);
  const focus = ease(clamp01((t - LEAVE.hammerIn) / 0.4));
  let expr = lerpExpression(NEUTRAL_FACE, IDEA, idea);
  expr = lerpExpression(expr, BONK, startle);
  expr = lerpExpression(expr, FOCUSED, focus * (1 - startle));
  face.set(expr, t > LEAVE.hammerIn ? 0 : blink);
  return t >= LEAVE.end;
}

// ---------------------------------------------------------------- mascot: du marteau au microscope
/** Temps forts de la sortie de la slide « marteau », en secondes. */
const SCOPE = { drop: 0.35, popIn: 0.6, place: 1.05, landed: 1.55, lean: 1.55, dive: 2.0, end: 3.4 };
/** Axe de l'oculaire (repère du microscope): incliné vers le public, pour que la caméra plonge dedans. */
const EYEPIECE_TILT = 0.55;

export const CURIOUS: Expression = [
  [0, 2.2, 1, 1, 0.12],
  [0, 0.3, 1, 1, -0.05],
  [1.6, -0.6, 1, 1, 0],
  [1.6, -0.6, 1, 1, 0],
  [1.5, 0, 0.5, 0.75, 0],
];

interface ProbeState {
  start: number;
  done: () => void;
  from?: { armA: number; armB: number; depth: number };
  /** Le marteau qui tombe (vitesse, rotation) une fois lâché. */
  hammer?: { vx: number; vy: number; vz: number; spin: number; bottom: number; resting: boolean };
  scope?: Microscope;
  /** Position du microscope au moment où il quitte la main (début du saut vers le bloc). */
  launch?: T.Vector3;
  landed?: boolean;
  camFrom?: { pos: T.Vector3; fov: number };
}

interface Microscope {
  group: T.Group;
  /** Centre du verre de l'oculaire et axe qui en sort (repère du microscope). */
  lens: T.Vector3;
  axis: T.Vector3;
}

/** Un petit microscope de labo aux couleurs de la mascotte (unités du monde, base à y = 0). */
export function buildMicroscope(THREE: ThreeModule): Microscope {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0xf2e2f8, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2838, roughness: 0.5, metalness: 0.3 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xe90464, roughness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c7d1, metalness: 0.85, roughness: 0.28 });
  const add = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(0.75, 0.12, 0.55), dark, 0, 0.06, 0); // pied
  add(new THREE.BoxGeometry(0.15, 0.9, 0.2), body, 0, 0.55, -0.2, 0.12); // potence
  add(new THREE.BoxGeometry(0.5, 0.05, 0.42), dark, 0, 0.42, 0.04); // platine
  add(new THREE.BoxGeometry(0.2, 0.012, 0.13), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), 0, 0.452, 0.04); // lame
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 20), steel, 0, 0.7, 0.04); // tourelle
  add(new THREE.CylinderGeometry(0.045, 0.03, 0.16, 16), steel, 0, 0.58, 0.04); // objectif
  for (const side of [-1, 1]) {
    const knob = add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 20), pink, side * 0.11, 0.5, -0.2);
    knob.rotation.z = Math.PI / 2;
  }
  // Tube incliné vers l'avant, oculaire au bout.
  const axis = new THREE.Vector3(0, Math.cos(EYEPIECE_TILT), Math.sin(EYEPIECE_TILT));
  const base = new THREE.Vector3(0, 0.74, 0.02);
  const tubeLen = 0.55;
  const tube = add(new THREE.CylinderGeometry(0.085, 0.085, tubeLen, 20), pink, 0, 0, 0, EYEPIECE_TILT);
  tube.position.copy(base).addScaledVector(axis, tubeLen / 2);
  const eyeLen = 0.2;
  const eye = add(new THREE.CylinderGeometry(0.11, 0.1, eyeLen, 24, 1, true), dark, 0, 0, 0, EYEPIECE_TILT);
  eye.position.copy(base).addScaledVector(axis, tubeLen + eyeLen / 2);
  const rim = add(new THREE.TorusGeometry(0.105, 0.018, 10, 32), steel, 0, 0, 0, EYEPIECE_TILT - Math.PI / 2);
  const top = base.clone().addScaledVector(axis, tubeLen + eyeLen);
  rim.position.copy(top);
  // Le verre: un disque lumineux (dégradé violet → rose), au fond de l'oculaire.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, '#2a1240');
  grad.addColorStop(0.6, '#3b1660');
  grad.addColorStop(0.85, '#8514f5');
  grad.addColorStop(1, '#e90464');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const lens = top.clone().addScaledVector(axis, -0.03);
  const glass = add(new THREE.CircleGeometry(0.1, 40), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0, EYEPIECE_TILT - Math.PI / 2);
  glass.position.copy(lens);
  return { group: g, lens, axis };
}

/**
 * Il lâche le marteau, un microscope apparaît dans sa main, il le pose sur le bloc JS, se penche,
 * et la caméra plonge dans l'oculaire jusqu'à ce que le verre remplisse l'écran
 * (la slide suivante s'ouvre en iris depuis le centre). Retourne true quand c'est fini.
 */
function microscopeExit(
  THREE: ThreeModule,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  t: number,
  delta: number,
  state: ProbeState,
  tools: Workshop,
  rig: ExitRig,
): boolean {
  const { pivot, body, uniforms, face, blink } = rig;
  const from = state.from!;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const dt = Math.min(delta, 0.05);

  // Bras baissé: on lève un peu (stop!), on lâche, on tient le microscope, on le tend vers le bloc.
  let armB: number;
  if (t < SCOPE.drop) armB = lerp(from.armB, HAMMER_CONTACT + 0.35, ease(t / SCOPE.drop));
  else if (t < SCOPE.place) armB = lerp(HAMMER_CONTACT + 0.35, 0.5, ease(clamp01((t - SCOPE.drop) / 0.35)));
  else if (t < SCOPE.landed) armB = 0.5 + 0.55 * Math.sin(Math.PI * clamp01((t - SCOPE.place) / (SCOPE.landed - SCOPE.place)));
  else armB = lerp(0.5, 0.25, ease(clamp01((t - SCOPE.landed) / 0.4)));
  uniforms.uArmB.value = armB;
  uniforms.uArmA.value = lerp(from.armA, t > SCOPE.lean ? 0.15 : -0.05, ease(clamp01(t / 0.4)));
  uniforms.uLegs.value.set(0, 0);
  tools.arm.rotation.z = armB;

  // Le marteau: lâché, il tombe en tournant devant le bloc et rebondit au sol.
  if (t >= SCOPE.drop && !state.hammer) {
    scene.attach(tools.hammer);
    const box = new THREE.Box3().setFromObject(tools.hammer);
    state.hammer = { vx: 1.2, vy: 0.8, vz: 1.4, spin: -6, bottom: tools.hammer.position.y - box.min.y, resting: false };
  }
  const h = state.hammer;
  if (h && !h.resting) {
    const m = tools.hammer;
    h.vy += GRAVITY * dt;
    m.position.x += h.vx * dt;
    m.position.y += h.vy * dt;
    m.position.z += h.vz * dt;
    m.rotation.z += h.spin * dt;
    if (m.position.y - h.bottom <= FLOOR_Y) {
      m.position.y = FLOOR_Y + h.bottom;
      h.vy *= -0.3;
      h.vx *= 0.4;
      h.vz *= 0.4;
      h.spin *= 0.3;
      if (Math.abs(h.vy) < 0.5) h.resting = true;
    }
  }

  // Le microscope: apparaît dans la main (rebond élastique), puis saute sur le bloc.
  if (t >= SCOPE.popIn && !state.scope) {
    state.scope = buildMicroscope(THREE);
    state.scope.group.rotation.y = -0.35;
    scene.add(state.scope.group);
  }
  const scope = state.scope;
  const handAt = tools.hand.getWorldPosition(new THREE.Vector3());
  const rest = new THREE.Vector3(tools.block.position.x + 0.2, tools.blockTop, tools.block.position.z);
  if (scope) {
    const g = scope.group;
    const pop = clamp01((t - SCOPE.popIn) / 0.4);
    const held = new THREE.Vector3(handAt.x + 0.05, handAt.y - 0.55, handAt.z + 0.2);
    if (t < SCOPE.place) {
      g.position.copy(held);
      g.scale.setScalar(Math.max(1 - Math.exp(-pop * 6) * Math.cos(pop * 12), 0.001));
    } else {
      state.launch ??= held.clone();
      const k = clamp01((t - SCOPE.place) / (SCOPE.landed - SCOPE.place));
      g.position.lerpVectors(state.launch, rest, ease(k));
      g.position.y += Math.sin(Math.PI * k) * 0.6; // petit saut
      const since = t - SCOPE.landed;
      const squash = since >= 0 && since < 0.4 ? 0.12 * Math.exp(-since * 9) * Math.cos(since * 30) : 0;
      g.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    }
  }
  // Le bloc et le clou restent comme ils étaient; un petit choc quand le microscope atterrit.
  const landedSince = t - SCOPE.landed;
  tools.update(t, delta, {
    armA: 0,
    armB,
    depth: from.depth,
    since: landedSince >= 0 ? landedSince : Infinity,
    strength: 0.3,
    hit: landedSince >= 0 ? 999 : -1,
    impact: 0,
    squash: 0,
    face: FOCUSED,
  });
  tools.arm.rotation.z = armB;

  // Il se penche vers le microscope, curieux.
  const lean = ease(clamp01((t - SCOPE.lean) / 0.45));
  pivot.rotation.set(0, lerp(HAMMER_TURN, 0.45, lean), lerp(0, -0.07, lean));
  body.rotation.x = 0.06 * lean;
  body.scale.set(1, 1, 1);
  const idea = clamp01(1 - (t - 0.15) / 0.35) * clamp01(t / 0.1);
  let expr = lerpExpression(FOCUSED, IDEA, idea);
  expr = lerpExpression(expr, NEUTRAL_FACE, clamp01((t - 0.5) / 0.3) * (1 - lean));
  expr = lerpExpression(expr, CURIOUS, lean);
  face.set(expr, blink);

  // La caméra plonge dans l'oculaire: elle se place dans son axe puis s'approche jusqu'au verre.
  if (scope && t >= SCOPE.dive) {
    state.camFrom ??= { pos: camera.position.clone(), fov: camera.fov };
    const k = clamp01((t - SCOPE.dive) / (SCOPE.end - SCOPE.dive));
    scope.group.updateMatrixWorld(true);
    const lens = scope.group.localToWorld(scope.lens.clone());
    const axis = scope.axis.clone().applyQuaternion(scope.group.quaternion).normalize();
    const above = lens.clone().addScaledVector(axis, 3);
    const inside = lens.clone().addScaledVector(axis, 0.12);
    // Courbe de Bézier: départ → au-dessus de l'oculaire → contre le verre, de plus en plus vite.
    const e = k * k * (3 - 2 * k) * 0.35 + k * k * k * 0.65;
    const a = state.camFrom.pos.clone().lerp(above, e);
    const b = above.clone().lerp(inside, e);
    camera.position.copy(a.lerp(b, e));
    const lookFrom = new THREE.Vector3(0, 0, 0);
    camera.lookAt(lookFrom.lerp(lens.clone().addScaledVector(axis, -1), ease(clamp01(k * 1.6))));
    camera.fov = lerp(state.camFrom.fov, 40, ease(k));
    camera.updateProjectionMatrix();
  }
  return t >= SCOPE.end;
}

// ---------------------------------------------------------------- mascot: elle regarde le compteur
/**
 * zone.js, terrifiée: sourcils très hauts, coins intérieurs relevés (la peur, pas la colère),
 * de grands blancs d'yeux avec de petites pupilles, bouche grande ouverte qui crie.
 */
export const TERRIFIED: Expression = [
  [0.6, 3.6, 1, 1, 0.38],
  [0.6, 3.6, 1, 1, -0.38],
  ID, // les yeux d'origine sont cachés sous les blancs; les pupilles sont des objets à part
  ID,
  [0.4, -1.6, 0.8, 1.6, 0],
];
/** Signaux, détendue (derrière ses lunettes de soleil): sourcils posés, grand sourire en coin. */
export const CHILL: Expression = [
  [0.4, 1.2, 1, 1, -0.06],
  [0.4, 1.2, 1, 1, 0.06],
  [1, -0.3, 1, 0.45, 0],
  [1, -0.3, 1, 0.45, 0],
  [0.8, 0.4, 1.25, 1, 0.06],
];

interface ReactProps {
  /** Blancs des yeux (visibles quand elle est terrifiée) et leurs pupilles. */
  sclera: T.Group;
  pupils: T.Mesh[];
  /** Lunettes de soleil et cocktail (visibles quand elle est détendue). */
  shades: T.Group;
  /** Bras baissé « rigide » (même angle que dans le shader) et le verre, gardé droit. */
  arm: T.Group;
  drink: T.Group;
  /** Matériau de la mascotte: on la fait pâlir de peur. */
  material: T.MeshStandardMaterial;
}

function buildReactProps(
  THREE: ThreeModule,
  mesh: T.Mesh,
  material: T.MeshStandardMaterial,
  at: { eyes: T.Vector2[]; z: number; shoulder: { x: number; y: number }; grip: { x: number; y: number } },
): ReactProps {
  // Blancs des yeux: ellipsoïdes aplatis, inclinés comme le visage bombé (ajusté sur le modèle:
  // jamais sous la surface du visage; la pupille noire dépasse juste au centre).
  // Assez épais pour couvrir entièrement l'œil d'origine (sommet à z≈50.7, devant du blanc à 50.9).
  const sclera = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0a10, roughness: 0.2 });
  const pupils: T.Mesh[] = [];
  at.eyes.forEach((eye, i) => {
    const side = i === 0 ? -1 : 1; // œil gauche puis droit
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), white);
    ball.scale.set(6.5, 8.5, 1.7);
    ball.position.set(eye.x, eye.y, 49.2 + at.z);
    ball.rotation.y = side * 0.5;
    // Pupille: petite sphère posée sur la surface du blanc (repère de la sphère unité, voir reactPose).
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black);
    pupil.scale.set(1.35 / 6.5, 1.35 / 8.5, 0.5);
    ball.add(pupil);
    pupils.push(pupil);
    sclera.add(ball);
  });
  mesh.add(sclera);

  // Lunettes de soleil: verres sombres, monture rose, posées comme les lunettes du papy.
  const shades = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0xe90464, roughness: 0.35 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.08, metalness: 0.6 });
  at.eyes.forEach((eye, i) => {
    const side = i === 0 ? -1 : 1;
    const lens = new THREE.Group();
    lens.position.set(eye.x, eye.y + 0.2, 52.6 + at.z);
    lens.rotation.y = side * 0.58;
    lens.add(new THREE.Mesh(new THREE.TorusGeometry(8.2, 1.1, 12, 40), frame));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(8, 36), lensMat);
    glass.scale.set(1.08, 0.85, 1);
    lens.children[0].scale.set(1.08, 0.85, 1);
    lens.add(glass);
    shades.add(lens);
  });
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.9, 10, 20, Math.PI), frame);
  bridge.position.set((at.eyes[0].x + at.eyes[1].x) / 2, 64.5, 56.4 + at.z); // milieu du visage
  shades.add(bridge);
  mesh.add(shades);

  // Le cocktail, dans la main baissée: bras rigide autour de l'épaule (même angle que le shader).
  const arm = new THREE.Group();
  arm.position.set(at.shoulder.x, at.shoulder.y, 0);
  mesh.add(arm);
  const drink = new THREE.Group(); // tenu par le pied; on le garde droit quel que soit l'angle du bras
  drink.position.set(at.grip.x - at.shoulder.x, at.grip.y - at.shoulder.y, 4);
  arm.add(drink);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const juice = new THREE.MeshStandardMaterial({ color: 0xff5fa2, emissive: 0xe90464, emissiveIntensity: 0.25, roughness: 0.3 });
  const part = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y - 4, 0); // le pied (y≈4) est dans la main
    m.rotation.z = rz;
    drink.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(5, 5, 0.8, 24), glassMat, 0, 0.4); // socle
  part(new THREE.CylinderGeometry(0.6, 0.6, 9, 12), glassMat, 0, 5); // pied
  part(new THREE.CylinderGeometry(9.5, 0.8, 9, 28, 1, true), glassMat, 0, 14); // coupe
  part(new THREE.CylinderGeometry(8.4, 1, 7.2, 28), juice, 0, 13.2); // boisson
  const slice = part(new THREE.CylinderGeometry(3.4, 3.4, 0.7, 20), new THREE.MeshStandardMaterial({ color: 0xffa53b, roughness: 0.5 }), 8.6, 18.2);
  slice.rotation.x = Math.PI / 2;
  part(new THREE.CylinderGeometry(0.45, 0.45, 17, 8), frame, -3.4, 21, 0.35); // paille
  part(new THREE.CylinderGeometry(0.25, 0.25, 10, 6), new THREE.MeshStandardMaterial({ color: 0xf2e2f8 }), 2.6, 21.5, -0.3); // pique
  part(new THREE.ConeGeometry(6, 3.2, 12), new THREE.MeshStandardMaterial({ color: 0x8514f5, roughness: 0.5 }), 4.2, 26.6, -0.3); // ombrelle

  return { sclera, pupils, shades, arm, drink, material };
}

/**
 * Elle est tournée vers le compteur (à sa droite).
 * zone.js: terrifiée. Blancs des yeux et pupilles qui tremblent, bouche qui crie, elle pâlit, se
 * recroqueville, bras levés pour se protéger, genoux qui s'entrechoquent; à chaque saut du compteur
 * elle bondit en arrière (gouttes de sueur). Plus le compteur grimpe, plus elle tremble.
 * Signaux: lunettes de soleil, main derrière la tête, cocktail à la main qu'elle lève de temps en
 * temps (« santé! »), penchée en arrière, elle se balance doucement.
 */
function reactPose(
  time: number,
  delta: number,
  state: { mood: Mode; k: number; at: number; pulse: number },
  rig: ExitRig,
  props: ReactProps | undefined,
): void {
  const { pivot, body, uniforms, face, baseY, blink } = rig;
  // k: 1 = terrifiée, 0 = détendue, avec une transition douce.
  const target = state.mood === 'zone' ? 1 : 0;
  state.k += (target - state.k) * Math.min(delta * 4, 1);
  const k = state.k;
  const lerp = (a: number, b: number) => a + (b - a) * k;
  const since = time - state.at;
  const jolt = since >= 0 ? Math.exp(-since * 4.5) : 0;
  const scare = jolt * k;
  const fear = k * Math.min(1, 0.55 + state.pulse / 120);
  const shiver = fear * (1 - scare * 0.4);

  // Bond en arrière (loin du compteur) à chaque saut du compteur, puis atterrissage écrasé.
  const hop = since >= 0 && since < 0.45 ? Math.sin((since / 0.45) * Math.PI) * 0.6 * k : 0;
  const land = since > 0.4 && since < 0.8 ? 0.07 * k * Math.exp(-(since - 0.4) * 9) * Math.cos((since - 0.4) * 30) : 0;
  pivot.position.x = -0.4 * k - scare * 0.55 + Math.sin(time * 53) * 0.035 * shiver;
  pivot.position.y = baseY + hop + (1 - k) * Math.sin(time * 1.1) * 0.03;
  // « Santé! » toutes les 5 s quand elle est détendue.
  const cheersT = (time % 5) / 5;
  const cheers = (1 - k) * (cheersT > 0.75 ? Math.sin(((cheersT - 0.75) / 0.25) * Math.PI) : 0);
  pivot.rotation.set(
    0,
    lerp(0.35, 0.55),
    lerp(Math.sin(time * 0.5) * 0.06, 0.13 + scare * 0.16 + Math.sin(time * 41) * 0.03 * shiver),
  );
  body.rotation.x = lerp(-0.14 + cheers * 0.05, -0.08 - scare * 0.1);
  const cower = 0.05 * fear;
  body.scale.set(1 + land * 0.5 + cower * 0.4, 1 - land - cower + (1 - k) * Math.sin(time * 1.1) * 0.008, 1 + land * 0.5);

  // Bras: main derrière la tête + cocktail levé (détendue) / bras devant pour se protéger (terrifiée).
  uniforms.uArmA.value = lerp(-0.5, 0.45 + 0.3 * scare + Math.sin(time * 37) * 0.04 * shiver);
  uniforms.uArmB.value = lerp(0.55 + cheers * 0.5 + Math.sin(time * 0.8) * 0.03, 1.25 + 0.3 * scare + Math.sin(time * 43) * 0.04 * shiver);
  // Genoux qui s'entrechoquent.
  const knock = Math.sin(time * 28) * 0.16 * fear;
  uniforms.uLegs.value.set(Math.max(0, knock), Math.max(0, -knock));

  // Visage: bouche qui crie encore plus fort au sursaut. Pupilles: voir plus bas.
  const terrified = TERRIFIED.map((f, i) =>
    i === 4 ? [f[0], f[1], f[2] + scare * 0.15, f[3] + scare * 0.35, f[4]] : f,
  ) as unknown as Expression;
  face.set(lerpExpression(CHILL, terrified, k), blink * (1 - k));

  if (props) {
    const pop = (x: number) => Math.max(x * x * (3 - 2 * x), 0.001);
    props.sclera.scale.setScalar(pop(Math.min(Math.max((k - 0.25) / 0.6, 0), 1)));
    // Pupilles braquées sur le compteur (à droite, un peu en haut) et qui tremblent de peur.
    // Coordonnées sur la sphère unité du blanc: (u, v) puis on se pose sur la surface.
    const u = 0.3 + (Math.sin(time * 61) + Math.sin(time * 37)) * 0.05 * fear;
    const v = 0.1 + Math.sin(time * 53) * 0.06 * fear;
    for (const pupil of props.pupils) pupil.position.set(u, v, Math.sqrt(Math.max(1 - u * u - v * v, 0)));
    const chill = pop(Math.min(Math.max((0.75 - k) / 0.6, 0), 1));
    props.shades.scale.setScalar(chill);
    props.drink.scale.setScalar(chill);
    props.arm.rotation.z = uniforms.uArmB.value;
    props.drink.rotation.z = -uniforms.uArmB.value; // le verre reste droit
    // Pâle de peur: un peu bleuie.
    props.material.color.setRGB(1 - 0.2 * fear, 1 - 0.13 * fear, 1);
  }
}

/** Gouttes de sueur: une qui coule en continu quand elle a peur, trois qui jaillissent à chaque sursaut. */
export function sweatDrops(THREE: ThreeModule, pivot: T.Group): { update(since: number, fear: number, time: number): void } {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xa8dcff,
    emissive: 0x3b82c4,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });
  const geo = new THREE.SphereGeometry(0.13, 14, 10);
  const make = () => {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    pivot.add(m);
    return m;
  };
  const burst = [
    { x: -1.9, y: 4.9, vx: -1.6, vy: 2.2 },
    { x: 1.7, y: 5.1, vx: 1.4, vy: 2.6 },
    { x: -1.2, y: 5.5, vx: -0.7, vy: 3.0 },
  ].map((d) => ({ m: make(), ...d }));
  const drips = [make(), make()];
  const stretch = new THREE.Vector3(1, 1.45, 1);
  return {
    update(since, fear, time) {
      const on = since >= 0 && since < 0.75 && fear > 0.5;
      for (const d of burst) {
        d.m.visible = on;
        if (!on) continue;
        d.m.position.set(d.x + d.vx * since, d.y + d.vy * since - 4.5 * since * since, 1.6);
        d.m.scale.setScalar(1 - since / 0.75).multiply(stretch);
      }
      drips.forEach((m, i) => {
        const phase = (time * 0.7 + i * 0.5) % 1;
        m.visible = fear > 0.5;
        m.position.set(i ? -2.2 : 2.0, 4.4 - phase * 1.6, 1.4);
        m.scale.setScalar(0.8 * Math.sin(Math.PI * phase)).multiply(stretch);
      });
    },
  };
}

// ---------------------------------------------------------------- mascot: slides « stage »
/** Ce qu'un script de slide « stage » peut piloter. Coordonnées du modèle via `at()` (unités du modèle). */
export interface StageRig {
  THREE: ThreeModule;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Pivot aux pieds (monde) et corps (inclinaison, écrasement). */
  pivot: T.Group;
  body: T.Group;
  /** Le maillage de la mascotte: y attacher des accessoires en unités du modèle. */
  mesh: T.Mesh;
  material: T.MeshStandardMaterial;
  uniforms: { uArmA: { value: number }; uArmB: { value: number }; uLegs: { value: T.Vector2 } };
  face: Face;
  baseY: number;
  /** Point du modèle (repère des fichiers OBJ) → repère du maillage recentré. */
  at(x: number, y: number, z?: number): T.Vector3;
  /** Épaules et mains (repère du maillage) du bras levé (A, côté gauche) et du bras baissé (B). */
  shoulderA: { x: number; y: number };
  gripA: { x: number; y: number };
  shoulderB: { x: number; y: number };
  gripB: { x: number; y: number };
  /** Centres des yeux (repère du maillage). */
  eyes: T.Vector2[];
  /** Repeint la mascotte (ex. MASCOT_COLORS). */
  paint(colors: readonly (readonly [number, number])[]): void;
  /** Prévenir la page (ex. « splash »). */
  cue(name: string): void;
  /** Clignement courant (0..1), à passer à face.set(). */
  blink: number;
}

/** Une slide « stage »: la mascotte joue la slide, étape par étape (→). */
export interface StageScript {
  setup(rig: StageRig): void;
  /** `beat`: étape courante (0 = arrivée sur la slide); `sinceBeat`: secondes depuis le début de l'étape. */
  update(rig: StageRig, time: number, delta: number, beat: number, sinceBeat: number): void;
}
