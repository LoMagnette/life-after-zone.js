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

export type DogPose = 'sit' | 'wag' | 'pant' | 'bark' | 'sleep' | 'excited';
export interface DogState {
  x: number;
  y: number;
  /** Hauteur assis, en % de la hauteur du plateau. */
  h: number;
  pose: DogPose;
  /** Médaille au collier (ex. « @Service() »). */
  tag?: string;
  /** Les images de profil (« excited ») regardent à droite: true pour qu'il regarde à gauche. */
  faceLeft?: boolean;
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
  /** Objet tenu. La baguette (le MCP) lance des étincelles. */
  holds?: 'cocktail' | 'book' | 'wand';
}

export type PropKind =
  | 'box' | 'crate' | 'polaroid' | 'flag' | 'button' | 'sign' | 'ball' | 'scale' | 'confetti'
  | 'tree' | 'pot' | 'easel' | 'machine' | 'belt' | 'house' | 'sun' | 'umbrella' | 'poster' | 'chip' | 'portal';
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
  /** Boîte emballée en cadeau: couleur du papier (ruban et nœud par-dessus). */
  gift?: string;
  patched?: boolean;
  tag?: string;
  shake?: boolean;
  /** Bouton enfoncé. */
  pressed?: boolean;
  /** Niche: fenêtre allumée (elle se met à jour), sonnette qui sonne. */
  lit?: boolean;
  ring?: boolean;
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
  /** Id d'un portail: ce qui passe sous le bord avant de son trou est découpé (on le voit tomber dedans). */
  hole?: string;
  /** Plan d'affichage (z-index) parmi les accessoires: le pot (1) passe entre le fond du portail et son bord avant (2). */
  z?: number;
  /** Portail: seulement le bord avant (la moitié proche de l'anneau), posé devant ce qui tombe dedans. */
  lip?: boolean;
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

/** Le portail sous le pot du sapin: le fond (derrière le pot) et le bord avant (devant), toujours ensemble. */
const PORTAL_W = 22;
const PORTAL: Partial<PropState> = { kind: 'portal', x: TREE_X, y: GROUND + 3 };
const portal = (change: Partial<PropState>) => ({ portal: change, lip: change });

/** Les marches du plan de migration. */
const STAIRS: Partial<PropState>[] = [0, 1, 2].map((i) => ({ kind: 'box', x: 50 + i * 15, y: GROUND, w: 15, h: 14 + i * 14, move: 1.2 }));
const stairTop = (i: number) => GROUND - (STAIRS[i].h ?? 0);

/** Les niches (les composants) d'Angular 22. */
const HOUSE_X = [50, 70, 90];
const houses = (extra: Partial<PropState> = {}) =>
  Object.fromEntries(HOUSE_X.map((x, i) => [`h${i + 1}`, { kind: 'house', x, y: GROUND, w: 12, ...extra } as Partial<PropState>]));

/** Hauteur (bas) des lignes du formulaire sur le chevalet, pour y poser une étiquette. */
const FIELD_Y = [46, 51];
/** Le nom tapé lettre par lettre dans le formulaire, puis la suite. */
function typing(word: string, next: NonNullable<Change['then']>): NonNullable<Change['then']> {
  let chain = next;
  for (let i = word.length; i >= 1; i--) {
    chain = { after: i === word.length ? 0.6 : 0.14, props: { easel: { lines: [`nom : ${word.slice(0, i)}`, 'poids : 35 kg ✓'] } }, then: chain };
  }
  // Les délais sont relatifs au maillon précédent: le premier attend que la mascotte soit arrivée.
  return chain;
}

/** La machine à migrer: un colis entre à gauche, ressort à droite avec son nouveau code. */
const BELT_Y = GROUND - 3;
/** Centre de la machine: au milieu du plateau. Le tapis, l'entrée, la sortie et les personnages en dépendent. */
const MACHINE_X = 50;
/** Papier cadeau des colis migrés, un par schematic. */
const WRAP: Record<string, string> = { m1: '#e8384f', m2: '#2fb67c', m3: '#3d8bfd' };

/** Un colis entre dans la machine (ancien code) et ressort emballé en cadeau (nouveau code). */
function migrate(id: string, before: string, after: string, previous?: string): Change {
  return {
    props: {
      ...(previous ? { [previous]: { x: 124, move: 1.2 } } : {}),
      [id]: { kind: 'box', x: MACHINE_X - 16, y: BELT_Y, w: 10, h: 10, label: before, front: false },
    },
    mascot: { pose: 'point' },
    then: {
      after: 0.4,
      props: { [id]: { x: MACHINE_X, move: 1.1 } },
      then: {
        after: 1.3,
        props: { machine: { busy: true } },
        then: {
          after: 1.1,
          props: { machine: { busy: false }, [id]: { x: MACHINE_X + 17, label: after, move: 1.0, check: true, gift: WRAP[id] } },
          // Un cadeau! Il saute de joie, tourné vers le colis.
          dog: { pose: 'excited', faceLeft: true },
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
        pot: { kind: 'pot', x: TREE_X, y: GROUND, w: 12, h: POT_H, label: 'zone.js' },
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
        easel: { kind: 'easel', x: 70, y: GROUND, w: 24, lines: ['nom : ___', 'poids : ___'], label: "S'inscrire", lit: false },
        scale: { kind: 'scale', x: 42, y: GROUND, w: 13, label: '— kg' },
      },
      mascot: { x: 90, h: 36, pose: 'idle' },
      dog: { x: 24, pose: 'sit', h: 30 },
    },
    // form(model): le chien monte sur la balance (le modèle), le poids part tout seul dans le formulaire.
    {
      // Posé sur le plateau de la balance (~2,5 % de haut), pas au-dessus.
      dog: { x: 42, y: GROUND - 2.4, pose: 'pant' },
      then: {
        after: 1.3,
        props: { scale: { label: '35 kg' }, chip: { kind: 'chip', x: 50, y: GROUND - 15, w: 6, label: '35 kg', move: 0.01 } },
        then: {
          after: 0.4,
          props: { chip: { x: 72.5, y: FIELD_Y[1], move: 0.9 } },
          then: { after: 1.0, props: { chip: null, easel: { lines: ['nom : ___', 'poids : 35 kg'] } } },
        },
      },
    },
    // Validation déclarative: les règles, affichées une fois; le formulaire se juge tout seul.
    {
      props: {
        poster: { kind: 'poster', x: 47, y: 30, w: 15, label: 'Règles', lines: ['nom : required', 'poids : min 25'], front: true },
      },
      then: {
        after: 0.9,
        props: { easel: { lines: ['nom : ___ ✗', 'poids : 35 kg ✓'] } },
        mascot: { mood: 'worried', pose: 'point' },
      },
    },
    // [formField]: elle tape le nom dans le champ… et c'est le modèle qui change: la médaille du chien.
    {
      mascot: { pose: 'point', mood: 'happy' },
      then: typing('Bouvier', {
        after: 0.4,
        props: { easel: { lines: ['nom : Bouvier ✓', 'poids : 35 kg ✓'], lit: true } },
        // Inscrit au concours: il saute de joie, la médaille au cou.
        dog: { tag: 'Bouvier', pose: 'excited' },
        then: { after: 0.8, mascot: { pose: 'cheer' } },
      }),
    },
  ],

  // 7 · Schematics: la grande machine à migrer. Un colis par schematic: l'ancien code entre, le nouveau sort.
  schematics: [
    {
      props: {
        tree: null,
        pot: null,
        easel: null,
        scale: null,
        poster: null,
        chip: null,
      },
      // Assez loin du cadeau pour qu'il puisse sauter (debout, de profil, il est plus large qu'assis).
      dog: { x: MACHINE_X + 31, y: GROUND, pose: 'sit', h: 26, tag: undefined },
      mascot: { x: MACHINE_X - 26, pose: 'idle', mood: 'proud', h: 30 },
      // La machine (devant les personnages) n'arrive qu'une fois qu'ils ont traversé le plateau.
      then: {
        after: 1.8,
        props: {
          belt: { kind: 'belt', x: MACHINE_X + 2, y: GROUND, w: 52 },
          machine: { kind: 'machine', x: MACHINE_X, y: GROUND - 2, w: 17, h: 42, front: true },
        },
      },
    },
    migrate('m1', '@Input()', 'input()'),
    migrate('m2', '@Output()', 'output()', 'm1'),
    migrate('m3', '@ViewChild()', 'viewChild()', 'm2'),
  ],

  // 8 · Angular 21: le sapin revient dans son pot… et le chien emporte le pot. L'arbre tient tout seul.
  'zoneless-21': [
    {
      props: {
        belt: null,
        machine: null,
        m1: null, m2: null, m3: null,
        tree: tree({ pulse: 0, star: true, on: [8, 5, 11, 12, 1, 3, 4], checks: undefined }),
        // Au-dessus du sapin (z 1: devant ses racines), et prêt à tomber dans le portail « portal ».
        pot: { kind: 'pot', x: TREE_X, y: GROUND, w: 12, h: POT_H, label: 'zone.js', hole: 'portal', z: 1 },
      },
      // Chacun reste de son côté (la mascotte venait de la gauche, le chien de la droite): personne ne traverse le sapin.
      mascot: { x: 30, h: 40, pose: 'idle', mood: 'happy' },
      dog: { x: 86, pose: 'sit', h: 28 },
    },
    {
      // Un coup de baguette: un portail s'ouvre sous le pot (il gonfle, puis se pose). Le pot tremble, glisse un peu,
      // puis il est aspiré dedans: on le voit passer sous le bord avant de l'anneau. Le portail s'embrase et se
      // referme; le sapin, resté en l'air, retombe: il tient tout seul.
      mascot: { pose: 'idle', holds: 'wand' },
      dog: { pose: 'bark' },
      props: {
        portal: { ...PORTAL, w: 0 },
        lip: { ...PORTAL, w: 0, lip: true, z: 2 },
      },
      then: {
        after: 0.1,
        props: portal({ w: PORTAL_W + 3, move: 0.35 }),
        then: {
          after: 0.35,
          props: portal({ w: PORTAL_W, move: 0.2 }),
          then: {
            after: 0.6,
            props: { pot: { shake: true } },
            then: {
              after: 0.6,
              // (Il garde son tremblement: l'enlever relancerait l'animation d'apparition.)
              props: { pot: { y: GROUND + 2.5, move: 0.5 } },
              then: {
                after: 0.5,
                // Aspiré: assez bas pour que même son bord du haut soit passé sous l'anneau.
                props: { pot: { y: GROUND + POT_H + 3, move: 0.35 } },
                then: {
                  after: 0.45,
                  props: { pot: null, ...portal({ w: PORTAL_W + 3, move: 0.15 }) },
                  then: {
                    after: 0.2,
                    props: portal({ w: 0, move: 0.3 }),
                    then: {
                      after: 0.4,
                      // Refermé: on l'enlève (ses étincelles ne s'empilent pas au pied du sapin), le sapin retombe.
                      props: { tree: { y: GROUND, move: 0.3 }, portal: null, lip: null },
                      then: {
                        after: 0.4,
                        mascot: { pose: 'cheer', holds: undefined },
                        dog: { pose: 'excited', faceLeft: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    // Un rendu ? Un signal, un événement, markForCheck. Rien d'autre.
    { dog: { x: 76, pose: 'bark' }, mascot: { pose: 'idle', holds: undefined }, props: { tree: { pulse: 4, touch: 14, flash: [14] } } },
  ],

  // 9 · Angular 22: une rue de niches (les composants), chacune avec sa sonnette. OnPush: une niche ne se met
  //     à jour que si on sonne chez elle. Eager: on sonne à une porte, et toutes les niches Eager s'allument.
  'onpush-22': [
    {
      props: { tree: { x: 140, move: 1.2 }, ...houses({ lit: false, ring: false }) },
      mascot: { x: HOUSE_X[1] - 11, h: 26, pose: 'idle', mood: 'happy' },
      dog: { x: 20, pose: 'sit', h: 28 },
      then: {
        after: 0.6,
        props: { sign: { kind: 'sign', x: 69, y: 24, w: 36, label: 'OnPush', move: 0.8, front: true } },
        then: {
          after: 1.8,
          // Elle sonne chez la deuxième niche: seule celle-là s'allume.
          mascot: { pose: 'point' },
          props: { h2: { ring: true, lit: true } },
          then: { after: 1.6, mascot: { pose: 'idle' }, props: { h2: { ring: false, lit: false } } },
        },
      },
    },
    { props: { sign: { label: 'Default → Eager' } } },
    // ng update colle « Eager » partout. Elle sonne à une seule porte… toutes les niches s'allument.
    {
      props: houses({ tag: 'Eager' }),
      mascot: { x: HOUSE_X[2] - 11 },
      then: {
        after: 1.0,
        mascot: { pose: 'point', mood: 'worried' },
        props: { ...houses({ tag: 'Eager', lit: true }), h3: { kind: 'house', x: HOUSE_X[2], y: GROUND, w: 12, tag: 'Eager', lit: true, ring: true } },
        then: { after: 1.6, mascot: { pose: 'idle' }, props: houses({ tag: 'Eager', lit: false, ring: false }) },
      },
    },
    // On les retire un par un (le chien passe de niche en niche)… et on sonne à nouveau: une seule niche.
    {
      dog: { x: HOUSE_X[0] },
      mascot: { x: 34, mood: 'happy' },
      props: { h1: { tag: undefined, check: true } },
      then: {
        after: 0.8,
        dog: { x: HOUSE_X[1] },
        props: { h2: { tag: undefined, check: true } },
        then: {
          after: 0.8,
          dog: { x: HOUSE_X[2] },
          props: { h3: { tag: undefined, check: true } },
          then: {
            after: 1.0,
            dog: { pose: 'wag' },
            mascot: { x: HOUSE_X[0] - 11, pose: 'point' },
            then: {
              after: 0.9,
              props: { h1: { ring: true, lit: true } },
              then: { after: 1.6, mascot: { pose: 'cheer' }, props: { h1: { ring: false, lit: false } } },
            },
          },
        },
      },
    },
  ],

  // 10 · Déjà tout en signaux: la plage. Soleil, parasol, cocktail; le chien dort dans le sable.
  'signal-full': [
    {
      props: {
        tree: null,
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
      // La balle attend par terre; elle la ramasse une fois arrivée.
      props: { ball: { kind: 'ball', x: 20, y: GROUND, w: 3, label: 'fetch()', front: true } },
      dog: { x: 32, h: 30, tag: undefined, pose: 'sit' },
      mascot: { x: 13, h: 36, pose: 'idle', mood: 'happy' },
      then: { after: 3.0, props: { ball: { y: GROUND - 24, move: 0.3 } } },
    },
    {
      mascot: { pose: 'throw' },
      props: { ball: { x: 125, y: GROUND - 40, move: 1.1 } },
      then: {
        after: 0.5,
        dog: { x: OFF_RIGHT },
        // Hors champ: la balle passe dans sa gueule, puis ils reviennent ensemble.
        then: {
          after: 3.0,
          props: { ball: { x: OFF_RIGHT - 7, y: GROUND - 9, move: 0.1 } },
          then: {
            after: 0.2,
            dog: { x: 32 },
            props: { ball: { x: 25, y: GROUND - 9, move: (OFF_RIGHT - 32) / 32 } },
            // Il rapporte la balle: tout fou, tourné vers elle.
            then: { after: 2.9, dog: { pose: 'excited', faceLeft: true }, props: { ball: { x: 23, y: GROUND, move: 0.3 } }, mascot: { pose: 'cheer' } },
          },
        },
      },
    },
    { props: { ball: { label: 'httpResource()' } }, mascot: { pose: 'point' }, dog: { pose: 'pant' } },
    { props: { sign: { kind: 'sign', x: 68, y: 30, w: 30, label: 'mutation() ?', move: 0.8, front: true } }, mascot: { pose: 'idle', mood: 'worried' } },
  ],

  // 13 · Selectorless: la médaille du chien porte son sélecteur; bientôt, on l'appelle par sa classe.
  selectorless: [
    {
      props: {
        ball: null,
        sign: null,
        selector: { kind: 'sign', x: 68, y: 28, w: 26, label: 'app-dog-card', move: 0.8, front: true },
        imports: { kind: 'box', x: 80, y: GROUND, w: 16, h: 16, label: 'imports: [DogCard]' },
      },
      mascot: { x: 46, h: 36, pose: 'idle', mood: 'happy' },
      dog: { x: 24, h: 30, pose: 'sit', tag: '<app-dog-card>' },
    },
    // <DogCard /> : on l'appelle par le nom de sa classe, la médaille change.
    { dog: { tag: '<DogCard />', pose: 'wag' }, mascot: { pose: 'point' } },
    // Plus de sélecteur: le panneau s'envole.
    { props: { selector: { y: -30, move: 0.9 } }, mascot: { pose: 'idle' } },
    // Plus d'imports: la boîte se replie, puis disparaît. Tout le monde est content.
    {
      props: { imports: { h: 0, move: 0.5 } },
      mascot: { pose: 'cheer' },
      dog: { pose: 'excited', faceLeft: false },
      then: { after: 0.6, props: { imports: null } },
    },
  ],

  // 14 · Une majeure par an: elle courait d'une mise à jour à l'autre; maintenant, cocktail et sieste.
  release: [
    {
      props: { selector: null, imports: null },
      mascot: { x: 56, h: 36, pose: 'idle', mood: 'happy' },
      dog: { x: 24, h: 30, pose: 'sit', tag: undefined },
    },
    // Avant: une majeure tous les 6 mois. Le panneau tombe, elle fait les cent pas.
    {
      props: { cadence: { kind: 'sign', x: 70, y: 28, w: 22, label: '6 mois', move: 0.8, front: true } },
      mascot: { pose: 'patrol', patrol: [44, 86], mood: 'worried' },
      dog: { pose: 'pant' },
    },
    // Maintenant: tous les ans. Elle s'arrête, souffle.
    { props: { cadence: { label: '12 mois' } }, mascot: { x: 56, pose: 'idle', mood: 'happy' }, dog: { pose: 'wag' } },
    // Plus de temps pour migrer: cocktail, lunettes de soleil, et le chien fait la sieste.
    { mascot: { mood: 'cool', holds: 'cocktail' }, dog: { pose: 'sleep' } },
  ],

  // 15 · Le plan: un grand escalier en carton, une étiquette par marche.
  plan: [
    {
      props: { ball: null, sign: null, selector: null, imports: null, cadence: null, ...Object.fromEntries(STAIRS.map((st, i) => [`s${i + 1}`, st])) },
      mascot: { x: 30, y: GROUND, pose: 'idle', h: 30, mood: 'happy', holds: undefined },
      dog: { x: 16, y: GROUND, pose: 'sit', h: 24, tag: undefined },
    },
    { mascot: { x: STAIRS[0].x, y: stairTop(0) }, dog: { x: 34 }, props: { s1: { label: 'ng update' } } },
    { mascot: { x: STAIRS[1].x, y: stairTop(1) }, dog: { x: STAIRS[0].x, y: stairTop(0) }, props: { s2: { label: 'schematics' } } },
    // Le MCP n'est pas une marche: c'est la baguette magique à sortir si une IA fait les schematics.
    // Elle la brandit, les étincelles tombent sur la marche... et l'étiquette apparaît.
    {
      mascot: { pose: 'point', holds: 'wand' },
      dog: { pose: 'wag' },
      then: { after: 0.8, props: { s2: { tag: 'IA ? → MCP' } } },
    },
    { mascot: { x: STAIRS[2].x, y: stairTop(2), pose: 'cheer', holds: undefined }, dog: { x: STAIRS[1].x, y: stairTop(1), pose: 'wag' }, props: { s3: { label: 'zoneless' } } },
  ],

  // 16 · À retenir: le coucher de soleil. Ils s'assoient côte à côte, puis partent vers l'horizon.
  conclusion: [
    {
      // L'escalier s'enfonce dans le sol et les ramène en bas; puis le soir tombe et le soleil se lève... en se couchant.
      props: {
        s1: { h: 0, move: 0.4 },
        s2: { h: 0, move: (stairTop(1) - GROUND) * -0.6 / 32 },
        s3: { h: 0, move: (stairTop(2) - GROUND) * -0.6 / 26 },
        sun: { kind: 'sun', x: 68, y: 120, w: 36, dusk: true, under: true },
      },
      mascot: { y: GROUND, h: 36, pose: 'idle', mood: 'happy' },
      dog: { y: GROUND, h: 28, pose: 'sit' },
      then: {
        after: 1.1,
        props: { ...Object.fromEntries(STAIRS.map((_, i) => [`s${i + 1}`, null])), sun: { y: 86, move: 1.8 } },
        dusk: true,
        mascot: { x: 57 },
        dog: { x: 37 },
      },
    },
    { mascot: { pose: 'point' } },
    { dog: { pose: 'wag' } },
    { mascot: { x: OFF_RIGHT + 6, pose: 'wave' }, dog: { x: OFF_RIGHT } },
  ],

  // 17 · Références: ils reviennent; elle lit, le chien dort.
  references: [{ dusk: false, props: { sun: null }, mascot: { x: 80, pose: 'idle', holds: 'book', mood: 'happy' }, dog: { x: 58, pose: 'sleep' } }],

  // 18 · Merci: confettis, révérence, un dernier aboiement.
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
