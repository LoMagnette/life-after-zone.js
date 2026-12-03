/** Animation propre à chaque image. */
export type ImageEffect = 'flashback' | 'spotlight';

export type SceneName = 'tree' | 'graph';

interface Base {
  id: string;
  /** Notes orateur, affichées avec la touche N. */
  notes: string;
}

export interface IconText {
  icon: string;
  text: string;
}

/** Un ou plusieurs pictogrammes qui partagent le même texte. */
export interface SocialGroup {
  icons: string[];
  text: string;
}

export type Slide = Base &
  (
    | { kind: 'title'; title: string; subtitle: string; meta: string; stage?: string; mascot?: boolean }
    | { kind: 'section'; number: number; title: string; subtitle?: string }
    /** Scène 3D plein cadre, sans texte (la mascotte retape JavaScript au marteau). */
    | { kind: 'workshop'; scene: 'hammer'; alt: string }
    | { kind: 'bullets'; title: string; items: string[] }
    | { kind: 'about'; title: string; photo: string; facts: IconText[]; socials: SocialGroup[] }
    | { kind: 'image'; image: string; alt: string; effect?: ImageEffect; text?: string; caption?: string }
    | { kind: 'quote'; text: string; caption?: string }
    /** Souvenir en 3D (mascotte en papy devant la bannière DevDay 2025), avec l'effet « flash-back ». */
    | { kind: 'memory'; scene: 'grandpa'; alt: string }
    /**
     * La mascotte joue la slide (script `stage` de stages.ts), étape par étape: `beats` appuis sur →
     * avant de passer à la slide suivante. `number`/`title`: ouverture de chapitre (texte à gauche).
     */
    | { kind: 'stage'; stage: string; alt: string; beats?: number; number?: number; title?: string }
    /** Question à la salle, devant la mascotte en 3D qui réfléchit. */
    | { kind: 'ask'; text: string; caption?: string }
    /** Code; avec `stage`, une mascotte joue l'idée à droite (étapes: `beats`), le code reste à gauche. */
    | { kind: 'code'; title?: string; file: string; code: string; caption?: string; stage?: string; beats?: number }
    | { kind: 'scene'; title?: string; alt?: string; scene: SceneName; hint?: string }
    /**
     * Slide en papier découpé: le texte sur des cartes à gauche (une ligne de `items` par étape, sauf si
     * `beats` dit autre chose), le plateau commun derrière (voir paper/story.ts, indexé par `id`).
     * `hero`: grand titre (ouverture, fin). `mono`: lignes en police code.
     */
    | {
        kind: 'paper';
        title: string;
        subtitle?: string;
        meta?: string;
        items?: string[];
        beats?: number;
        hero?: boolean;
        mono?: boolean;
        /** Logo épinglé dans le coin de la carte de titre (ex. l'événement sur la couverture). */
        logo?: IconText;
        /** QR code sur sa propre carte, assez grand pour être scanné depuis la salle (`text`: la légende). */
        qr?: IconText;
        /** Mes réseaux, en pastilles (comme sur la slide « Qui suis-je »). */
        socials?: SocialGroup[];
      }
  );

/** Forme du fichier JSON: le code est stocké ligne par ligne pour rester lisible. */
export type SlideJson =
  | Exclude<Slide, { kind: 'code' }>
  | (Omit<Extract<Slide, { kind: 'code' }>, 'code'> & { code: string[] });
