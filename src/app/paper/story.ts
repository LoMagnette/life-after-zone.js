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
 * Les cartes de texte tiennent dans le coin en haut à gauche (x < 36, y < 45): le reste du plateau
 * est à la scène, y compris le bas à gauche.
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
  | 'tree' | 'pot' | 'easel' | 'machine' | 'belt' | 'house' | 'sun' | 'umbrella';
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
  /** Soleil couchant (orange, plus bas). */
  dusk?: boolean;
  /** Derrière le sol (le soleil qui se couche derrière l'horizon). */
  under?: boolean;
}

export interface StageState {
  dog: DogState;
  mascot: MascotState;
  props: Record<string, PropState>;
  /** Virage sépia du plateau (souvenir). */
  sepia: boolean;
  /** Ciel du soir. */
  dusk: boolean;
}

/** Un changement: ce qui bouge, et éventuellement la suite, quelques secondes plus tard. */
export interface Change {
  dog?: Partial<DogState>;
  mascot?: Partial<MascotState>;
  /** `null` retire l'accessoire du plateau. */
  props?: Record<string, Partial<PropState> | null>;
  sepia?: boolean;
  dusk?: boolean;
  then?: Change & { after: number };
}

const OFF_RIGHT = 118;

export const START: StageState = {
  dog: { x: OFF_RIGHT, y: GROUND, h: 30, pose: 'sit' },
  mascot: { x: OFF_RIGHT + 8, y: GROUND, h: 44, pose: 'idle', mood: 'happy' },
  props: {},
  sepia: false,
  dusk: false,
};

/** Le sapin (l'arbre des composants) et son pot « zone.js »: au centre, en grand. */
const TREE_X = 58;
const POT_H = 11;
const tree = (extra: Partial<PropState> = {}): Partial<PropState> => ({ kind: 'tree', x: TREE_X, y: GROUND - POT_H + 4, w: 31, ...extra });

/** Les marches du plan de migration. */
const STAIRS: Partial<PropState>[] = [0, 1, 2, 3].map((i) => ({ kind: 'box', x: 48 + i * 13, y: GROUND, w: 13, h: 12 + i * 12, move: 1.2 }));
const stairTop = (i: number) => GROUND - (STAIRS[i].h ?? 0);

/** Les niches (les composants) d'Angular 22. */
const HOUSE_X = [48, 62, 76, 90];
const houses = (extra: Partial<PropState> = {}) =>
  Object.fromEntries(HOUSE_X.map((x, i) => [`h${i + 1}`, { kind: 'house', x, y: GROUND, w: 11, ...extra } as Partial<PropState>]));

/** La machine à migrer: un colis entre à gauche, ressort à droite avec son nouveau code. */
const BELT_Y = GROUND - 3;
function migrate(id: string, before: string, after: string, previous?: string): Change {
  return {
    props: {
      ...(previous ? { [previous]: { x: 124, move: 1.2 } } : {}),
      [id]: { kind: 'box', x: 36, y: BELT_Y, w: 11, h: 10, label: before, front: false },
    },
    mascot: { pose: 'point' },
    then: {
      after: 0.4,
      props: { [id]: { x: 60, move: 1.3 } },
      then: {
        after: 1.3,
        props: { machine: { busy: true } },
        then: {
          after: 1.1,
          props: { machine: { busy: false }, [id]: { x: 81, label: after, move: 1.0, check: true } },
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

  // 3 · L'an dernier: une grande photo souvenir épinglée au mur, en sépia. → le dernier commit: zoneless.
  'last-year': [
    {
      sepia: true,
      mascot: { x: 84, pose: 'point', mood: 'happy', h: 40 },
      dog: { x: 28, h: 30, pose: 'sit' },
      props: { photo: { kind: 'polaroid', x: 56, y: 46, w: 28, rot: -3, label: 'DevDay 2025 · Mons' } },
    },
    { mascot: { pose: 'cheer' }, dog: { pose: 'wag' } },
  ],

  // 4 · Zone.js: l'appli est un grand sapin dans un pot « zone.js ». Une ampoule touchée: tout l'arbre s'allume.
  zonejs: [
    {
      sepia: false,
      props: {
        photo: null,
        tree: tree({ checks: 0 }),
        pot: { kind: 'pot', x: TREE_X, y: GROUND, w: 12, h: POT_H, label: 'zone.js', front: true },
      },
      mascot: { x: 86, h: 40, pose: 'idle', mood: 'happy' },
      dog: { x: 26, pose: 'sit', h: 28 },
    },
    // Un clic: le chien touche une ampoule… et tout l'arbre est vérifié.
    { dog: { x: 39, pose: 'bark' }, props: { tree: { pulse: 1, touch: 7, sweep: true, checks: 15 } } },
    { mascot: { x: 80, pose: 'point', mood: 'worried' }, props: { tree: { pulse: 2, touch: 14, checks: 30 } } },
    // À chaque événement: les événements s'enchaînent, le compteur s'emballe.
    { props: { tree: { pulse: 3, touch: undefined, loop: true, checks: 45 } }, mascot: { pose: 'idle', mood: 'tired' }, dog: { pose: 'sit' } },
    // Et ça pèse: le pot grossit, l'arbre monte avec.
    { props: { pot: { w: 17, h: 18, move: 0.6 }, tree: { y: GROUND - 18 + 4, move: 0.6 } } },
  ],

  // 5 · Signaux: même arbre, même geste; seules les ampoules qui dépendent du signal s'allument.
  signals: [
    {
      props: { pot: { w: 12, h: POT_H }, tree: tree({ pulse: 0, loop: false, sweep: false, touch: undefined, checks: 0 }) },
      mascot: { x: 86, pose: 'idle', mood: 'happy' },
      dog: { x: 26, pose: 'sit' },
    },
    // signal(): une ampoule, une seule.
    { dog: { x: 39, pose: 'bark' }, props: { tree: { pulse: 1, touch: 8, flash: [8], checks: 1 } } },
    // computed(): l'ampoule et celles qui en dépendent.
    { mascot: { x: 80, pose: 'point' }, props: { tree: { pulse: 2, touch: 5, flash: [5, 11, 12], on: [8], checks: 4 } } },
    // input() / model() / output(): du parent vers les enfants.
    { dog: { pose: 'wag' }, props: { tree: { pulse: 3, touch: 1, flash: [1, 3, 4], on: [8, 5, 11, 12], checks: 7 } } },
    // effect(): en dernier, l'étoile.
    { mascot: { pose: 'cheer' }, props: { tree: { pulse: 0, on: [8, 5, 11, 12, 1, 3, 4], star: true, checks: 8 } } },
  ],

  // 6 · Signal Forms: le concours canin. Le chien monte sur la balance, le formulaire se remplit tout seul.
  'signal-forms': [
    {
      props: {
        tree: { x: 140, move: 1.4 },
        pot: { x: 140, move: 1.4 },
        easel: { kind: 'easel', x: 70, y: GROUND, w: 24, lines: ['nom : —', 'poids : —'] },
        scale: { kind: 'scale', x: 42, y: GROUND, w: 13, label: '— kg' },
      },
      mascot: { x: 92, h: 36, pose: 'idle' },
      dog: { x: 22, pose: 'sit', h: 30 },
    },
    // form(model): le modèle (le chien sur la balance) remplit le formulaire.
    { dog: { x: 42, y: GROUND - 4, pose: 'pant' }, props: { scale: { label: '12 kg' }, easel: { lines: ['nom : Bouvier', 'poids : 12 kg'] } } },
    // Validation déclarative: 12 kg, refusé… il se redresse: 35 kg, validé.
    {
      props: { easel: { lines: ['nom : Bouvier ✓', 'poids : 12 kg ✗'] } },
      mascot: { mood: 'worried' },
      then: { after: 1.4, props: { scale: { label: '35 kg' }, easel: { lines: ['nom : Bouvier ✓', 'poids : 35 kg ✓'] } }, mascot: { pose: 'cheer', mood: 'happy' } },
    },
    { mascot: { pose: 'point' }, dog: { pose: 'wag' } },
  ],

  // 7 · Schematics: la grande machine à migrer. Un colis par schematic: l'ancien code entre, le nouveau sort.
  schematics: [
    {
      props: {
        tree: null,
        pot: null,
        easel: null,
        scale: null,
        belt: { kind: 'belt', x: 60, y: GROUND, w: 66 },
        machine: { kind: 'machine', x: 60, y: GROUND - 2, w: 19, h: 42, front: true },
      },
      dog: { x: 93, y: GROUND, pose: 'sit', h: 28 },
      mascot: { x: 16, pose: 'idle', mood: 'proud', h: 34 },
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
        tree: tree({ pulse: 0, star: true, on: [8, 5, 11, 12, 1, 3, 4], checks: undefined }),
        pot: { kind: 'pot', x: TREE_X, y: GROUND, w: 12, h: POT_H, label: 'zone.js', front: true },
      },
      mascot: { x: 86, h: 40, pose: 'idle', mood: 'happy' },
      dog: { x: 26, pose: 'sit', h: 28 },
    },
    {
      dog: { x: 66, pose: 'sit' },
      then: {
        after: 1.2,
        dog: { x: OFF_RIGHT + 8 },
        props: { pot: { x: OFF_RIGHT, move: 2.4 } },
        mascot: { pose: 'wave' },
        then: {
          after: 0.6,
          props: { tree: { y: GROUND, move: 0.4 } },
          then: { after: 2.8, props: { pot: null }, dog: { x: 36, pose: 'wag' }, mascot: { pose: 'cheer' } },
        },
      },
    },
    // Un rendu ? Un signal, un événement, markForCheck. Rien d'autre.
    { dog: { x: 39, pose: 'bark' }, mascot: { pose: 'idle' }, props: { tree: { pulse: 4, touch: 7, flash: [7] } } },
  ],

  // 9 · Angular 22: une rue de niches (les composants). Le chien appuie sur le bouton, la banderole « OnPush » se déroule.
  'onpush-22': [
    {
      props: { tree: { x: 140, move: 1.2 }, button: { kind: 'button', x: 30, y: GROUND, w: 8 }, ...houses() },
      mascot: { x: 10, h: 34, pose: 'idle', mood: 'happy' },
      dog: { x: 22, pose: 'bark', h: 28 },
      then: {
        after: 1.0,
        props: { button: { pressed: true }, sign: { kind: 'sign', x: 69, y: 26, w: 36, label: 'OnPush', move: 0.8, front: true } },
        mascot: { pose: 'cheer' },
      },
    },
    { props: { sign: { label: 'Default → Eager' } }, mascot: { pose: 'idle' }, dog: { pose: 'sit' } },
    { props: houses({ tag: 'Eager' }), mascot: { pose: 'point' } },
    // On les retire un par un: le chien passe de niche en niche.
    {
      dog: { x: HOUSE_X[0] },
      props: { h1: { tag: undefined, check: true } },
      then: {
        after: 0.8,
        dog: { x: HOUSE_X[1] },
        props: { h2: { tag: undefined, check: true } },
        then: {
          after: 0.8,
          dog: { x: HOUSE_X[2] },
          props: { h3: { tag: undefined, check: true } },
          then: { after: 0.8, dog: { x: HOUSE_X[3], pose: 'wag' }, props: { h4: { tag: undefined, check: true } }, mascot: { pose: 'cheer' } },
        },
      },
    },
  ],

  // 10 · Déjà tout en signaux: la plage. Soleil, parasol, cocktail; le chien dort dans le sable.
  'signal-full': [
    {
      props: {
        tree: null,
        button: null,
        sign: null,
        ...Object.fromEntries(HOUSE_X.map((_, i) => [`h${i + 1}`, null])),
        sun: { kind: 'sun', x: 82, y: 30, w: 14 },
        umbrella: { kind: 'umbrella', x: 54, y: GROUND, w: 36 },
      },
      mascot: { x: 56, h: 34, pose: 'idle', mood: 'cool', holds: 'cocktail' },
      dog: { x: 32, pose: 'sleep', h: 28 },
    },
    {},
    // Un peu de ménage: le chien se réveille, le soleil se couche un peu.
    { dog: { pose: 'wag' }, props: { sun: { y: 44, move: 1.2 } } },
  ],

  // 11 · @Service(): la médaille du chien change. Le chien en grand, au centre.
  service: [
    {
      props: { sun: null, umbrella: null },
      mascot: { x: 84, h: 40, pose: 'point', mood: 'proud', holds: undefined },
      dog: { x: 54, pose: 'sit', tag: "@Injectable({ providedIn: 'root' })", h: 46 },
    },
    { dog: { tag: '@Service()', pose: 'wag' }, mascot: { pose: 'cheer' } },
  ],

  // 12 · HTTP: elle lance la balle « fetch() » d'un bout à l'autre du plateau, il court la chercher.
  http: [
    {
      props: { ball: { kind: 'ball', x: 20, y: GROUND - 24, w: 3, label: 'fetch()', front: true } },
      dog: { x: 32, h: 30, tag: undefined, pose: 'sit' },
      mascot: { x: 13, h: 36, pose: 'idle', mood: 'happy' },
    },
    {
      mascot: { pose: 'throw' },
      props: { ball: { x: 125, y: GROUND - 40, move: 1.1 } },
      then: {
        after: 0.5,
        dog: { x: OFF_RIGHT },
        then: { after: 2.4, dog: { x: 32, pose: 'wag' }, props: { ball: { x: 26, y: GROUND, move: 2.4 } }, mascot: { pose: 'cheer' } },
      },
    },
    { props: { ball: { label: 'httpResource()' } }, mascot: { pose: 'point' }, dog: { pose: 'pant' } },
    { props: { sign: { kind: 'sign', x: 68, y: 30, w: 30, label: 'mutation() ?', move: 0.8, front: true } }, mascot: { pose: 'idle', mood: 'worried' } },
  ],

  // 13 · Le plan: un grand escalier en carton, une étiquette par marche.
  plan: [
    {
      props: { ball: null, sign: null, ...Object.fromEntries(STAIRS.map((st, i) => [`s${i + 1}`, st])) },
      mascot: { x: 30, y: GROUND, pose: 'idle', h: 30, mood: 'happy' },
      dog: { x: 16, y: GROUND, pose: 'sit', h: 24 },
    },
    { mascot: { x: STAIRS[0].x, y: stairTop(0) }, dog: { x: 30 }, props: { s1: { label: 'ng update' } } },
    { mascot: { x: STAIRS[1].x, y: stairTop(1) }, dog: { x: STAIRS[0].x, y: stairTop(0) }, props: { s2: { label: 'schematics' } } },
    { mascot: { x: STAIRS[2].x, y: stairTop(2) }, dog: { x: STAIRS[1].x, y: stairTop(1) }, props: { s3: { label: 'MCP' } } },
    { mascot: { x: STAIRS[3].x, y: stairTop(3), pose: 'cheer' }, dog: { x: STAIRS[2].x, y: stairTop(2), pose: 'wag' }, props: { s4: { label: 'zoneless' } } },
  ],

  // 14 · À retenir: le coucher de soleil. Ils s'assoient côte à côte, puis partent vers l'horizon.
  conclusion: [
    {
      props: { ...Object.fromEntries(STAIRS.map((_, i) => [`s${i + 1}`, null])), sun: { kind: 'sun', x: 68, y: 86, w: 36, dusk: true, under: true } },
      dusk: true,
      mascot: { x: 54, y: GROUND, h: 36, pose: 'idle', mood: 'happy' },
      dog: { x: 40, y: GROUND, h: 28, pose: 'sit' },
    },
    { mascot: { pose: 'point' } },
    { dog: { pose: 'wag' } },
    { mascot: { x: OFF_RIGHT + 6, pose: 'wave' }, dog: { x: OFF_RIGHT } },
  ],

  // 15 · Références: ils reviennent; elle lit, le chien dort.
  references: [{ dusk: false, props: { sun: null }, mascot: { x: 80, pose: 'idle', holds: 'book', mood: 'happy' }, dog: { x: 58, pose: 'sleep' } }],

  // 16 · Merci: confettis, révérence, un dernier aboiement.
  feedback: [
    {
      props: { confetti: { kind: 'confetti', x: 50, y: 0, w: 100, front: true } },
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
    dusk: c.dusk ?? state.dusk,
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
