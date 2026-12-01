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

export type PropKind = 'box' | 'crate' | 'polaroid' | 'flag' | 'button' | 'sign' | 'ball' | 'scale' | 'confetti';
export interface PropState {
  kind: PropKind;
  x: number;
  y: number;
  /** Largeur en % de la largeur du plateau; hauteur en % de la hauteur (boîtes, caisses). */
  w: number;
  h?: number;
  label?: string;
  rot?: number;
  /** Boîte: pastille verte « migré », étiquette collée (« Eager »), tremblement (re-rendu). */
  check?: boolean;
  tag?: string;
  shake?: boolean;
  /** Bouton enfoncé. */
  pressed?: boolean;
  /** Durée du déplacement vers ce nouvel état (s). */
  move?: number;
  /** Au-dessus des personnages. */
  front?: boolean;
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

/** Les quatre boîtes « composants » (chapitres 4 à 15), posées au sol à droite. */
const BOX_X = [72, 79, 86, 93];
const boxes = (extra: Partial<PropState> = {}) =>
  Object.fromEntries(BOX_X.map((x, i) => [`b${i + 1}`, { kind: 'box', x, y: GROUND, w: 6, h: 11, front: true, ...extra } as Partial<PropState>]));
/** Les boîtes empilées en escalier (le plan de migration). */
const STAIRS: Partial<PropState>[] = BOX_X.map((x, i) => ({ x: 60 + i * 9, w: 9, h: 9 + i * 9, move: 1.2, front: false }));
const stairTop = (i: number) => GROUND - (STAIRS[i].h ?? 0);

export const STORY: Record<string, Change[]> = {
  // 1 · Titre: ils arrivent de la droite (depuis l'état START), la mascotte salue.
  title: [{ dog: { x: 64, pose: 'wag' }, mascot: { x: 82, pose: 'wave' } }],

  // 2 · Qui suis-je: la mascotte sort, le chien (le mien) reste, assis près du texte.
  me: [{ mascot: { x: OFF_RIGHT + 8, pose: 'idle' }, dog: { x: 88, h: 26, pose: 'pant' } }],

  // 3 · L'an dernier: une photo souvenir épinglée au mur, en sépia.
  'last-year': [
    {
      sepia: true,
      mascot: { x: 84, pose: 'point', mood: 'happy' },
      dog: { x: 62, h: 30, pose: 'sit' },
      props: { photo: { kind: 'polaroid', x: 72, y: 46, w: 17, rot: -4, label: 'DevDay 2025 · Mons' } },
    },
    {},
    {},
    {},
    { mascot: { pose: 'cheer' }, dog: { pose: 'wag' } },
  ],

  // 4 · Zone.js: la photo tombe, les boîtes arrivent; elle court de boîte en boîte, épuisée.
  zonejs: [
    {
      sepia: false,
      props: {
        photo: null,
        ...boxes(),
        zone: { kind: 'crate', x: 63, y: GROUND, w: 8, h: 13, label: 'zone.js' },
      },
      mascot: { pose: 'patrol', patrol: [72, 93], mood: 'worried', h: 34 },
      dog: { x: 54, pose: 'sit', h: 26 },
    },
    {},
    { props: boxes({ shake: true }) },
    { mascot: { mood: 'tired' } },
    { props: { zone: { w: 11, h: 18, move: 0.6 } } },
  ],

  // 5 · Signaux: le chien sait quelle boîte a changé. Il aboie devant, elle y va directement.
  signals: [
    {
      props: { ...boxes({ shake: false }), zone: { x: 63, w: 6, h: 9 }, flag: { kind: 'flag', x: BOX_X[1] + 1, y: GROUND - 11, w: 2.2, front: true } },
      mascot: { pose: 'point', mood: 'happy', patrol: undefined, x: BOX_X[1] },
      dog: { x: 53, pose: 'bark' },
    },
    { props: { flag: { x: BOX_X[3] + 1 } }, mascot: { x: BOX_X[3] }, dog: { pose: 'bark', x: 55 } },
    { props: { flag: { x: BOX_X[0] + 1 } }, mascot: { x: BOX_X[0] }, dog: { pose: 'bark', x: 54 } },
    { props: { flag: { x: BOX_X[2] + 1 } }, mascot: { x: BOX_X[2] }, dog: { pose: 'bark', x: 55 } },
    { props: { flag: null }, mascot: { x: 82, pose: 'idle' }, dog: { pose: 'wag', x: 54 } },
  ],

  // 6 · Signal Forms: une balance; le chien monte dessus, le formulaire valide « 35 kg ».
  'signal-forms': [
    {
      props: { ...boxes({ x: 125, move: 1.2 }), scale: { kind: 'scale', x: 70, y: GROUND, w: 12, label: '? kg' } },
      mascot: { x: 88, pose: 'idle' },
      dog: { x: 56, pose: 'sit' },
    },
    {},
    { dog: { x: 70, y: GROUND - 4, pose: 'pant' }, props: { scale: { label: '35 kg' } } },
    { props: { scale: { label: '35 kg ✓' } }, mascot: { pose: 'cheer' } },
    {},
    { mascot: { pose: 'idle' }, dog: { pose: 'wag' } },
  ],

  // 7 · Schematics: les boîtes reviennent; une pastille « migré » par schematic.
  schematics: [
    {
      props: { scale: null, ...Object.fromEntries(BOX_X.map((x, i) => [`b${i + 1}`, { x, move: 1 }])) },
      dog: { x: 55, y: GROUND, pose: 'sit' },
      mascot: { x: 82, pose: 'idle', mood: 'proud' },
    },
    { props: { b1: { check: true } }, mascot: { x: BOX_X[0], pose: 'point' } },
    { props: { b2: { check: true } }, mascot: { x: BOX_X[1] } },
    { props: { b3: { check: true } }, mascot: { x: BOX_X[2] } },
    { props: { b4: { check: true } }, mascot: { x: BOX_X[3] } },
    { mascot: { x: 82, pose: 'cheer' }, dog: { pose: 'wag' } },
  ],

  // 8 · Angular 21: le chien tire la caisse zone.js hors du plateau, et revient tout fier.
  'zoneless-21': [
    { props: { zone: { x: 63, w: 8, h: 13 } }, mascot: { x: 82, pose: 'idle', mood: 'happy' }, dog: { x: 55, pose: 'sit' } },
    {
      dog: { x: 70, pose: 'sit' },
      mascot: { pose: 'wave' },
      then: {
        after: 1.4,
        dog: { x: OFF_RIGHT + 4 },
        props: { zone: { x: OFF_RIGHT - 4, move: 1.6 } },
        then: { after: 2.6, props: { zone: null }, dog: { x: 60, pose: 'wag' }, mascot: { pose: 'cheer' } },
      },
    },
    { mascot: { pose: 'idle' } },
    { dog: { pose: 'sit' } },
    { mascot: { pose: 'point' } },
    { mascot: { pose: 'idle', mood: 'proud' } },
  ],

  // 9 · Angular 22: le chien appuie sur le gros bouton, « OnPush » descend; les anciens composants reçoivent « Eager ».
  'onpush-22': [
    {
      props: { button: { kind: 'button', x: 63, y: GROUND, w: 6 } },
      mascot: { x: 82, pose: 'idle', mood: 'happy' },
      dog: { x: 55, pose: 'sit' },
    },
    {
      dog: { x: 58, pose: 'bark' },
      then: {
        after: 0.9,
        props: { button: { pressed: true }, sign: { kind: 'sign', x: 74, y: 30, w: 24, label: 'OnPush', move: 0.8, front: true } },
        mascot: { pose: 'cheer' },
      },
    },
    { props: { sign: { label: 'Default → Eager' } }, mascot: { pose: 'idle' }, dog: { pose: 'sit' } },
    { props: Object.fromEntries(BOX_X.map((_, i) => [`b${i + 1}`, { tag: 'Eager', check: false }])), mascot: { pose: 'point' } },
    {},
    { props: { b1: { tag: undefined }, b2: { tag: undefined } }, mascot: { pose: 'cheer' } },
  ],

  // 10 · Déjà tout en signaux: on se détend. Lunettes de soleil, cocktail; le chien dort.
  'signal-full': [
    {
      props: { button: null, sign: null, ...Object.fromEntries(BOX_X.map((_, i) => [`b${i + 1}`, { tag: undefined, check: true }])) },
      mascot: { x: 66, pose: 'idle', mood: 'cool', holds: 'cocktail' },
      dog: { x: 56, pose: 'sleep' },
    },
  ],

  // 11 · @Service(): le chien porte sa médaille de chien d'assistance.
  service: [
    { mascot: { x: 82, pose: 'point', mood: 'proud', holds: undefined }, dog: { x: 62, pose: 'wag', tag: '@Service()', h: 34 } },
  ],

  // 12 · HTTP: elle lance la balle « fetch() », il court la chercher.
  http: [
    {
      dog: { x: 70, h: 30, tag: undefined, pose: 'sit' },
      mascot: { x: 58, pose: 'idle', mood: 'happy' },
      props: { ball: { kind: 'ball', x: 63, y: GROUND - 22, w: 2.6, label: 'fetch()', front: true } },
    },
    {
      mascot: { pose: 'throw' },
      props: { ball: { x: 125, y: GROUND - 30, move: 0.8 } },
      then: {
        after: 0.5,
        dog: { x: OFF_RIGHT },
        then: { after: 2.2, dog: { x: 70, pose: 'wag' }, props: { ball: { x: 65, y: GROUND, move: 1.6 } }, mascot: { pose: 'cheer' } },
      },
    },
    { mascot: { pose: 'idle' } },
    {},
    {},
    { dog: { pose: 'pant' } },
  ],

  // 13 · Le plan: les boîtes deviennent un escalier, une marche par étape.
  plan: [
    {
      props: { ball: null, ...Object.fromEntries(STAIRS.map((s, i) => [`b${i + 1}`, { ...s, check: false, tag: undefined }])) },
      mascot: { x: 52, y: GROUND, pose: 'idle', h: 26 },
      dog: { x: 64, y: GROUND, pose: 'sit', h: 22 },
    },
    { mascot: { x: STAIRS[0].x, y: stairTop(0) } },
    { mascot: { x: STAIRS[1].x, y: stairTop(1) }, dog: { x: STAIRS[0].x, y: stairTop(0) } },
    { mascot: { x: STAIRS[2].x, y: stairTop(2) }, dog: { x: STAIRS[1].x, y: stairTop(1) } },
    { mascot: { x: STAIRS[3].x, y: stairTop(3), pose: 'cheer' }, dog: { x: STAIRS[2].x, y: stairTop(2), pose: 'wag' } },
  ],

  // 14 · À retenir: ils redescendent, côte à côte.
  conclusion: [
    {
      props: Object.fromEntries(BOX_X.map((x, i) => [`b${i + 1}`, { x: 92, w: 8, h: 13, y: GROUND - i * 13, move: 1.2 }])),
      mascot: { x: 78, y: GROUND, h: 44, pose: 'idle', mood: 'happy' },
      dog: { x: 62, y: GROUND, h: 30, pose: 'sit' },
    },
    { mascot: { pose: 'point' } },
    {},
    {},
    { mascot: { pose: 'cheer' }, dog: { pose: 'wag' } },
  ],

  // 15 · Références: elle lit, le chien dort.
  references: [{ mascot: { pose: 'idle', holds: 'book', mood: 'happy' }, dog: { pose: 'sleep' } }],

  // 16 · Merci: confettis, révérence, un dernier aboiement.
  feedback: [
    {
      props: { ...Object.fromEntries(BOX_X.map((_, i) => [`b${i + 1}`, null])), confetti: { kind: 'confetti', x: 50, y: 0, w: 100, front: true } },
      mascot: { x: 82, pose: 'bow', holds: undefined },
      dog: { x: 64, pose: 'bark' },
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
