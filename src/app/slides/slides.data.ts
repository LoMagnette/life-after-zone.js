import slidesJson from './slides.json';
import type { Slide, SlideJson } from './slides.model';

export type { Slide, SceneName } from './slides.model';

/**
 * Le contenu vit dans slides.json (facile à relire, à diffuser, à retraduire).
 * Les blocs de code y sont des tableaux de lignes, on les recolle ici.
 */
export const SLIDES: Slide[] = (slidesJson as unknown as SlideJson[]).map((s) =>
  s.kind === 'code' ? { ...s, code: s.code.join('\n') } : s,
);

/** Nombre d'étapes (→) d'une slide avant de passer à la suivante. Slides en papier: une ligne de texte par étape. */
export function beatsOf(s: Slide | undefined): number {
  if (s?.kind === 'paper') return s.beats ?? s.items?.length ?? 0;
  return s?.kind === 'stage' || s?.kind === 'code' ? (s.beats ?? 0) : 0;
}
