import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  output,
  Output,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { form, FormField, min, minLength, required } from '@angular/forms/signals';
import { NewDog } from './dog';

@Component({
  selector: 'app-register-form',
  imports: [ReactiveFormsModule, FormField],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form (submit)="submit($event)">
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
  dog = signal<NewDog>({ name: '', weight: 30 });
  registered = output<NewDog>();
  form = form(this.dog, (dog) => {
    required(dog.name);
    min(dog.weight, 30);
    minLength(dog.name, 3);
  });

  protected submit(event: Event): void {
    event.preventDefault();
    this.registered.emit(this.form().value());
    this.form().reset();
  }
}
