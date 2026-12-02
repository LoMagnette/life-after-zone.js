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

/** Les bouviers du chenil (ids 1 à 8, ceux de dogs.json) ont chacun leur portrait. */
const PORTRAITS = 8;

/** Le portrait du chien; un nouveau venu n'a pas encore le sien: un dessin de bouvier assis. */
export const portrait = (dog: Dog) =>
  dog.id <= PORTRAITS ? `/bouvier/portraits/portrait-${dog.id}.webp` : '/bouvier/sit-1.png';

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
