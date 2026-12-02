export interface Dog {
  id: number;
  name: string;
  coat: string;
  weight: number;
  age: number;
  trait: string;
}

/** Ce que le formulaire d'inscription renvoie. */
export interface NewDog {
  name: string;
  weight: number;
}

/** Un dessin de bouvier assis par chien (il y en a six). */
export const portrait = (dog: Dog) => `/bouvier/sit-${(dog.id % 6) + 1}.png`;

/** Les os donnés, gardés dans le navigateur d'une visite à l'autre. */
const BONES_KEY = 'chenil.bones';

export function loadBones(): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(BONES_KEY) ?? '{}') as Record<number, number>;
  } catch {
    return {};
  }
}

export function saveBones(bones: Record<number, number>): void {
  localStorage.setItem(BONES_KEY, JSON.stringify(bones));
}
