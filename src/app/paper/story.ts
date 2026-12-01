/**
 * L'histoire du deck en papier découpé: un seul plateau qui se transforme d'une slide à l'autre.
 *
 * Chaque slide (par son id dans slides.json) donne une liste de changements, un par étape:
 * l'index 0 s'applique à l'arrivée sur la slide, l'index n après n appuis sur →.
 * On n'écrit que ce qui change: l'état d'une étape est la somme de tout ce qui précède.
 * C'est ce qui fait la continuité: la caisse zone.js posée au chapitre 4 est toujours là au chapitre 8,
 * les boîtes des composants deviennent l'escalier de la migration, etc.
 *
 * Coordonnées en % du plateau (16:9): x = centre, y = ligne du sol sous l'objet, h = hauteur.
 * Les cartes de texte occupent la moitié gauche: les personnages jouent surtout à droite (x > 50).
 */

export const GROUND = 88;

export type DogPose = 'sit' | 'wag' | 'pant' | 'bark' | 'sleep';
export interface DogState {
  x: number;
  y: number;
  /** Hauteur assis, en % de la hauteur du plateau. */
  h: number;
  pose: DogPose;
  /** Médaille au collier (ex. « @Service() »). */
  tag?: string;
}

export type MascotPose = 'idle' | 'wave' | 'point' | 'cheer' | 'patrol' | 'throw' | 'bow';
export type Mood = 'happy' | 'worried' | 'tired' | 'cool' | 'proud';
export interface MascotState {
  x: number;
  y: number;
  h: number;
  pose: MascotPose;
  mood: Mood;
  /** « patrol »: aller-retour entre ces deux x, sans fin. */
  patrol?: [number, number];
  /** Objet tenu. */
  holds?: 'cocktail' | 'book';
}

export type PropKind =
  | 'box' | 'crate' | 'polaroid' | 'flag' | 'button' | 'sign' | 'ball' | 'scale' | 'confetti'
  | 'tree' | 'pot' | 'easel' | 'machine' | 'belt';
export interface PropState {
  kind: PropKind;
  x: number;
  y: number;
  /** Largeur en % de la largeur du plateau; hauteur en % de la hauteur (boîtes, caisses). */
  w: number;
  h?: number;
  label?: string;
  rot?: number;
  /** Boîte: pastille verte « migré », étiquette collée (« Eager »), tremblement (re-rendu), pansements (patché). */
  check?: boolean;
  patched?: boolean;
  tag?: string;
  shake?: boolean;
  /** Bouton enfoncé. */
  pressed?: boolean;
  /** Durée du déplacement vers ce nouvel état (s). */
  move?: number;
  /** Au-dessus des personnages. */
  front?: boolean;

  // ---- sapin (paper-tree.ts)
  /** Change à chaque événement: relance l'allumage. */
  pulse?: number;
  /** zone.js: tout l'arbre s'allume, de haut en bas. */
  sweep?: boolean;
  /** Signaux: seulement ces ampoules, dans cet ordre. */
  flash?: number[];
  /** Ampoules allumées en continu. */
  on?: number[];
  /** Ampoule touchée (étincelle). */
  touch?: number;
  /** Un événement après l'autre, sans fin. */
  loop?: boolean;
  star?: boolean;
  /** Étiquettes collées sur des ampoules (index → texte). */
  tags?: Record<number, string>;
  /** Compteur « composants vérifiés » (absent: pas de compteur). */
  checks?: number;

  // ---- chevalet (formulaire), machine
  lines?: string[];
  busy?: boolean;
}

export interface StageState {
  dog: DogState;
  mascot: MascotState;
  props: Record<string, PropState>;
  /** Virage sépia du plateau (souvenir). */
  sepia: boolean;
}

/** Un changement: ce qui bouge, et éventuellement la suite, quelques secondes plus tard. */
export interface Change {
  dog?: Partial<DogState>;
  mascot?: Partial<MascotState>;
  /** `null` retire l'accessoire du plateau. */
  props?: Record<string, Partial<PropState> | null>;
  sepia?: boolean;
  then?: Change & { after: number };
}

const OFF_RIGHT = 118;

export const START: StageState = {
  dog: { x: OFF_RIGHT, y: GROUND, h: 30, pose: 'sit' },
  mascot: { x: OFF_RIGHT + 8, y: GROUND, h: 44, pose: 'idle', mood: 'happy' },
  props: {},
  sepia: false,
};

/** Le sapin (l'arbre des composants) et son pot « zone.js ». */
const TREE_X = 73;
const POT_H = 10;
const tree = (extra: Partial<PropState> = {}): Partial<PropState> => ({ kind: 'tree', x: TREE_X, y: GROUND - POT_H + 4, w: 27, ...extra });
const ALL = Array.from({ length: 15 }, (_, i) => i);

/** Les marches du plan de migration. */
const STAIRS: Partial<PropState>[] = [0, 1, 2, 3].map((i) => ({ kind: 'box', x: 60 + i * 9, y: GROUND, w: 9, h: 9 + i * 9, move: 1.2 }));
const stairTop = (i: number) => GROUND - (STAIRS[i].h ?? 0);

/** La machine à migrer: un colis entre à gauche, ressort à droite avec son nouveau code. */
const BELT_Y = GROUND - 3;
function migrate(id: string, before: string, after: string, previous?: string): Change {
  return {
    props: {
      ...(previous ? { [previous]: { x: 124, move: 1.2 } } : {}),
      [id]: { kind: 'box', x: 62, y: BELT_Y, w: 9, h: 8, label: before, front: false },
    },
    mascot: { pose: 'point' },
    then: {
      after: 0.4,
      props: { [id]: { x: 74, move: 1.1 } },
      then: {
        after: 1.1,
        props: { machine: { busy: true } },
        then: {
          after: 1.1,
          props: { machine: { busy: false }, [id]: { x: 88, label: after, move: 1.0, check: true } },
          dog: { pose: 'wag' },
        },
      },
    },
  };
}

export const STORY: Record<string, Change[]> = {
  // 1 · Titre: ils arrivent de la droite (depuis l'état START), la mascotte salue.
  title: [{ dog: { x: 64, pose: 'wag' }, mascot: { x: 82, pose: 'wave' } }],

  // 2 · Qui suis-je: la mascotte sort, le chien (le mien) reste, assis près du texte.
  me: [{ mascot: { x: OFF_RIGHT + 8, pose: 'idle' }, dog: { x: 88, h: 26, pose: 'pant' } }],

  // 3 · L'an dernier: une photo souvenir épinglée au mur, en sépia. → le dernier commit: zoneless.
  'last-year': [
    {
      sepia: true,
      mascot: { x: 84, pose: 'point', mood: 'happy' },
      dog: { x: 62, h: 30, pose: 'sit' },
      props: { photo: { kind: 'polaroid', x: 72, y: 44, w: 17, rot: -4, label: 'DevDay 2025 · Mons' } },
    },
    { mascot: { pose: 'cheer' }, dog: { pose: 'wag' } },
  ],

  // 4 · Zone.js: l'appli est un sapin dans un pot « zone.js ». Une ampoule touchée: tout l'arbre s'allume.
  zonejs: [
    {
      sepia: false,
      props: {
        photo: null,
        tree: tree({ checks: 0 }),
        pot: { kind: 'pot', x: TREE_X, y: GROUND, w: 10, h: POT_H, label: 'zone.js', front: true },
      },
      mascot: { x: 91, h: 34, pose: 'idle', mood: 'happy' },
      dog: { x: 55, pose: 'sit', h: 26 },
    },
    // Un clic: le chien touche une ampoule… et tout l'arbre est vérifié.
    { dog: { x: 61, pose: 'bark' }, props: { tree: { pulse: 1, touch: 7, sweep: true, checks: 15 } } },
    { mascot: { pose: 'point', mood: 'worried' }, props: { tree: { pulse: 2, touch: 13, checks: 30 } } },
    // À chaque fois: les événements s'enchaînent, le compteur s'emballe.
    { props: { tree: { pulse: 3, touch: undefined, loop: true, checks: 45 } }, mascot: { pose: 'idle', mood: 'tired' }, dog: { pose: 'sit' } },
    // Et ça pèse: le pot grossit, l'arbre monte avec.
    { props: { pot: { w: 13, h: 16, move: 0.6 }, tree: { y: GROUND - 16 + 4, move: 0.6 } } },
  ],

  // 5 · Signaux: même arbre, même geste; seules les ampoules qui dépendent du signal s'allument.
  signals: [
    {
      props: { pot: { w: 10, h: POT_H }, tree: tree({ pulse: 0, loop: false, sweep: false, touch: undefined, checks: 0 }) },
      mascot: { x: 91, pose: 'idle', mood: 'happy' },
      dog: { x: 55, pose: 'sit' },
    },
    // signal(): une ampoule, une seule.
    { dog: { x: 61, pose: 'bark' }, props: { tree: { pulse: 1, touch: 8, flash: [8], checks: 1 } } },
    // computed(): l'ampoule et celles qui en dépendent.
    { mascot: { pose: 'point' }, props: { tree: { pulse: 2, touch: 5, flash: [5, 11, 12], on: [8], checks: 4 } } },
    // input() / model() / output(): du parent vers les enfants.
    { dog: { pose: 'wag' }, props: { tree: { pulse: 3, touch: 1, flash: [1, 3, 4], on: [8, 5, 11, 12], checks: 7 } } },
    // effect(): en dernier, l'étoile.
    { mascot: { pose: 'cheer' }, props: { tree: { pulse: 0, on: [8, 5, 11, 12, 1, 3, 4], star: true, checks: 8 } } },
  ],

  // 6 · Signal Forms: le concours canin. Le chien monte sur la balance, le formulaire se remplit tout seul.
  'signal-forms': [
    {
      props: {
        tree: { x: 128, move: 1.4 },
        pot: { x: 128, move: 1.4 },
        easel: { kind: 'easel', x: 80, y: GROUND, w: 19, lines: ['nom : —', 'poids : —'] },
        scale: { kind: 'scale', x: 61, y: GROUND, w: 11, label: '— kg' },
      },
      mascot: { x: 95, h: 30, pose: 'idle' },
      dog: { x: 52, pose: 'sit' },
    },
    // form(model): le modèle (le chien sur la balance) remplit le formulaire.
    { dog: { x: 61, y: GROUND - 4, pose: 'pant' }, props: { scale: { label: '12 kg' }, easel: { lines: ['nom : Bouvier', 'poids : 12 kg'] } } },
    // Validation déclarative: 12 kg, refusé… il se redresse: 35 kg, validé.
    {
      props: { easel: { lines: ['nom : Bouvier ✓', 'poids : 12 kg ✗'] } },
      mascot: { mood: 'worried' },
      then: { after: 1.4, props: { scale: { label: '35 kg' }, easel: { lines: ['nom : Bouvier ✓', 'poids : 35 kg ✓'] } }, mascot: { pose: 'cheer', mood: 'happy' } },
    },
    { mascot: { pose: 'point' }, dog: { pose: 'wag' } },
  ],

  // 7 · Schematics: la machine à migrer. Un colis par schematic: l'ancien code entre, le nouveau sort.
  schematics: [
    {
      props: {
        easel: null,
        scale: null,
        belt: { kind: 'belt', x: 74, y: GROUND, w: 40 },
        machine: { kind: 'machine', x: 74, y: GROUND - 2, w: 14, h: 30, front: true },
      },
      dog: { x: 96, y: GROUND, pose: 'sit', h: 24 },
      mascot: { x: 50, pose: 'idle', mood: 'proud', h: 30 },
    },
    migrate('m1', '*ngIf', '@if'),
    migrate('m2', 'constructor(…)', 'inject()', 'm1'),
    migrate('m3', '@Input()', 'input()', 'm2'),
    migrate('m4', '@Output()', 'output()', 'm3'),
    migrate('m5', '@ViewChild()', 'viewChild()', 'm4'),
  ],

  // 8 · Angular 21: le sapin revient dans son pot… et le chien emporte le pot. L'arbre tient tout seul.
  'zoneless-21': [
    {
      props: {
        belt: null,
        machine: null,
        m1: null, m2: null, m3: null, m4: null, m5: null,
        tree: tree({ x: TREE_X, move: 1.4, pulse: 0, star: true, checks: undefined }),
        pot: { x: TREE_X, move: 1.4 },
      },
      mascot: { x: 91, h: 34, pose: 'idle', mood: 'happy' },
      dog: { x: 55, pose: 'sit', h: 26 },
    },
    {
      dog: { x: 66, pose: 'sit' },
      then: {
        after: 1.2,
        dog: { x: OFF_RIGHT + 6 },
        props: { pot: { x: OFF_RIGHT - 2, move: 1.8 } },
        mascot: { pose: 'wave' },
        then: {
          after: 0.5,
          props: { tree: { y: GROUND, move: 0.4 } },
          then: { after: 2.4, props: { pot: null }, dog: { x: 58, pose: 'wag' }, mascot: { pose: 'cheer' } },
        },
      },
    },
    // Un rendu ? Un signal, un événement, markForCheck. Rien d'autre.
    { dog: { pose: 'bark' }, mascot: { pose: 'idle' }, props: { tree: { pulse: 4, touch: 8, flash: [8] } } },
  ],

  // 9 · Angular 22: le chien appuie sur le gros bouton, « OnPush » descend; des ampoules reçoivent « Eager ».
  'onpush-22': [
    {
      props: { tree: { pulse: 0, flash: [], on: [8] }, button: { kind: 'button', x: 57, y: GROUND, w: 6 } },
      mascot: { x: 91, pose: 'idle', mood: 'happy' },
      dog: { x: 52, pose: 'bark' },
      then: {
        after: 1.0,
        props: { button: { pressed: true }, sign: { kind: 'sign', x: 75, y: 18, w: 22, label: 'OnPush', move: 0.8, front: true } },
        mascot: { pose: 'cheer' },
      },
    },
    { props: { sign: { label: 'Default → Eager' } }, mascot: { pose: 'idle' }, dog: { pose: 'sit' } },
    { props: { tree: { tags: { 3: 'Eager', 6: 'Eager', 7: 'Eager', 14: 'Eager' } } }, mascot: { pose: 'point' } },
    // On les retire un par un.
    {
      props: { tree: { tags: { 6: 'Eager', 7: 'Eager', 14: 'Eager' } } },
      then: {
        after: 0.7,
        props: { tree: { tags: { 7: 'Eager', 14: 'Eager' } } },
        then: { after: 0.7, props: { tree: { tags: { 14: 'Eager' } } }, then: { after: 0.7, props: { tree: { tags: {} } }, mascot: { pose: 'cheer' } } },
      },
    },
  ],

  // 10 · Déjà tout en signaux: on se détend sous le sapin. Lunettes de soleil, cocktail; le chien dort.
  'signal-full': [
    {
      props: { button: null, sign: null, tree: { on: [0, 2, 5, 8, 11] } },
      mascot: { x: 56, pose: 'idle', mood: 'cool', holds: 'cocktail' },
      dog: { x: 92, pose: 'sleep' },
    },
    {},
    // Un peu de ménage: on range, le chien se réveille.
    { dog: { pose: 'wag' }, props: { tree: { on: [] } } },
  ],

  // 11 · @Service(): la médaille du chien change.
  service: [
    { mascot: { x: 91, pose: 'point', mood: 'proud', holds: undefined }, dog: { x: 58, pose: 'sit', tag: "@Injectable({ providedIn: 'root' })", h: 34 } },
    { dog: { tag: '@Service()', pose: 'wag' }, mascot: { pose: 'cheer' } },
  ],

  // 12 · HTTP: le sapin sort; elle lance la balle « fetch() », il court la chercher.
  http: [
    {
      props: { tree: { x: 128, move: 1.4 }, ball: { kind: 'ball', x: 63, y: GROUND - 22, w: 2.6, label: 'fetch()', front: true } },
      dog: { x: 72, h: 30, tag: undefined, pose: 'sit' },
      mascot: { x: 58, pose: 'idle', mood: 'happy' },
    },
    {
      mascot: { pose: 'throw' },
      props: { ball: { x: 125, y: GROUND - 30, move: 0.8 } },
      then: {
        after: 0.5,
        dog: { x: OFF_RIGHT },
        then: { after: 2.2, dog: { x: 72, pose: 'wag' }, props: { ball: { x: 66, y: GROUND, move: 1.6 } }, mascot: { pose: 'cheer' } },
      },
    },
    { props: { ball: { label: 'httpResource()' } }, mascot: { pose: 'point' }, dog: { pose: 'pant' } },
    { props: { sign: { kind: 'sign', x: 76, y: 26, w: 22, label: 'mutation() ?', move: 0.8, front: true } }, mascot: { pose: 'idle', mood: 'worried' } },
  ],

  // 13 · Le plan: un escalier en carton, une étiquette par marche.
  plan: [
    {
      props: { ball: null, sign: null, ...Object.fromEntries(STAIRS.map((st, i) => [`s${i + 1}`, st])) },
      mascot: { x: 52, y: GROUND, pose: 'idle', h: 26, mood: 'happy' },
      dog: { x: 64, y: GROUND, pose: 'sit', h: 22 },
    },
    { mascot: { x: STAIRS[0].x, y: stairTop(0) }, props: { s1: { label: 'ng update' } } },
    { mascot: { x: STAIRS[1].x, y: stairTop(1) }, dog: { x: STAIRS[0].x, y: stairTop(0) }, props: { s2: { label: 'schematics' } } },
    { mascot: { x: STAIRS[2].x, y: stairTop(2) }, dog: { x: STAIRS[1].x, y: stairTop(1) }, props: { s3: { label: 'MCP' } } },
    { mascot: { x: STAIRS[3].x, y: stairTop(3), pose: 'cheer' }, dog: { x: STAIRS[2].x, y: stairTop(2), pose: 'wag' }, props: { s4: { label: 'zoneless' } } },
  ],

  // 14 · À retenir: le sapin revient, tout illuminé; ils sont dessous.
  conclusion: [
    {
      props: {
        ...Object.fromEntries(STAIRS.map((_, i) => [`s${i + 1}`, null])),
        tree: { x: TREE_X, y: GROUND, move: 1.4, on: ALL, star: true, tags: {} },
      },
      mascot: { x: 91, y: GROUND, h: 36, pose: 'idle', mood: 'happy' },
      dog: { x: 58, y: GROUND, h: 28, pose: 'sit' },
    },
    { mascot: { pose: 'point' } },
    { dog: { pose: 'wag' } },
    { mascot: { pose: 'cheer' } },
  ],

  // 15 · Références: elle lit, le chien dort.
  references: [{ mascot: { pose: 'idle', holds: 'book', mood: 'happy' }, dog: { pose: 'sleep' } }],

  // 16 · Merci: confettis, révérence, un dernier aboiement.
  feedback: [
    {
      props: { tree: { x: 128, move: 1.2 }, confetti: { kind: 'confetti', x: 50, y: 0, w: 100, front: true } },
      mascot: { x: 82, h: 44, pose: 'bow', holds: undefined },
      dog: { x: 64, h: 30, pose: 'bark' },
    },
  ],
};

function merge(state: StageState, c: Change): StageState {
  const props = { ...state.props };
  for (const [id, p] of Object.entries(c.props ?? {})) {
    if (p === null) delete props[id];
    else props[id] = { ...(props[id] ?? { kind: 'box', x: 0, y: GROUND, w: 8 }), move: undefined, ...p } as PropState;
  }
  return {
    dog: { ...state.dog, ...c.dog },
    mascot: { ...state.mascot, ...c.mascot },
    props,
    sepia: c.sepia ?? state.sepia,
  };
}

/** Un changement et toute sa suite, appliqués d'un coup (étapes déjà passées). */
function settle(state: StageState, c: Change): StageState {
  let s = merge(state, c);
  for (let t = c.then; t; t = t.then) s = merge(s, t);
  return s;
}

/**
 * L'état du plateau à la slide `ids[index]`, étape `beat`, et la suite à jouer (changements différés)
 * pour l'étape courante. `beats(i)`: nombre d'étapes de la slide i (toutes jouées quand on la quitte).
 */
export function resolve(ids: string[], index: number, beat: number, beats: (i: number) => number): { state: StageState; then?: Change['then'] } {
  let state = START;
  for (let i = 0; i < index; i++) {
    const changes = STORY[ids[i]] ?? [];
    for (let b = 0; b <= beats(i) && b < changes.length; b++) state = settle(state, changes[b]);
  }
  const changes = STORY[ids[index]] ?? [];
  for (let b = 0; b < beat && b < changes.length; b++) state = settle(state, changes[b]);
  const current = changes[beat];
  if (!current) return { state };
  return { state: merge(state, current), then: current.then };
}

export function applyChange(state: StageState, c: Change): StageState {
  return merge(state, c);
}
