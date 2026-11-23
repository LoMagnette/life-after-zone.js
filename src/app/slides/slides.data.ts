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
