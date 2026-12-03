import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { form, FormField, min, minLength, required } from '@angular/forms/signals';
import { NewDog } from './dog';

@Component({
  selector: 'app-register-form',
  imports: [ReactiveFormsModule, FormField],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form (submit)="submit()">
      <h2>Inscrire un bouvier</h2>
      <label>Nom <input [formField]="form.name" /></label>
      @if (form.name().touched() && form.name().invalid()) {
        <p class="error">Trois lettres minimum</p>
      }
      <label>Poids (kg) <input type="number" [formField]="form.weight" /></label>
      @if (form.weight().invalid()) {
        <p class="error">Trop léger pour un bouvier</p>
      }
      <button class="primary" [disabled]="form().invalid()">Inscrire</button>
    </form>
  `,
})
export class RegisterForm {
  dog = signal<NewDog>({ name: '', weight: 35 });
  form = form(this.dog, (dog) => {
    required(dog.name);
    required(dog.weight);
    min(dog.weight, 20);
    minLength(dog.name, 3);
  });
  registered = output<NewDog>();

  protected submit(): void {
    this.registered.emit(this.form().value());
    this.form().reset();
  }
}
