# Démo 4: l'inscription (on part de la solution de l'étape 3)

Le starter contient déjà `httpResource`, le filtre et les cartes. On ajoute le formulaire.

```ts
import { FormField, form, min, minLength, required } from '@angular/forms/signals';

protected readonly dogForm = form(this.model, (path) => {
  required(path.name, { message: 'Il lui faut un nom' });
  minLength(path.name, 3, { message: 'Trois lettres minimum' });
  min(path.weight, 20, { message: 'Trop léger pour un bouvier' });
});
```
`imports: [FormField, JsonPipe]`

Template:
```html
<input [formField]="dogForm.name" />
@if (dogForm.name().touched()) {
  @for (e of dogForm.name().errors(); track $index) { <p class="error">{{ e.message ?? e.kind }}</p> }
}
<select [formField]="dogForm.coat">…</select>
<input type="number" [formField]="dogForm.weight" />
<button type="submit" [disabled]="dogForm().invalid()">Inscrire au chenil</button>
```
Supprimer `patch()` et les `(input)` / `(change)`.

Submit: `if (this.dogForm().invalid()) return;` puis `this.dogForm().reset({ ...EMPTY })` à la place de `model.set`.

**À dire**: le modèle reste la source de vérité, pas de `valueChanges`, pas de `patchValue`. Pas de schematic de migration depuis les Reactive Forms.


**Après**: inscrire « Abc » ajoute une carte en tête de liste; les autres compteurs de rendus ne bougent pas. C'est l'app complète.