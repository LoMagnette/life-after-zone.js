import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { FormField, form, min, minLength, required } from '@angular/forms/signals';
import { NewDog } from './dog';

@Component({
  selector: 'app-register-form',
  imports: [FormField],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form (submit)="submit($event)">
      <h2>Inscrire un bouvier</h2>
      <label>Nom <input [formField]="dogForm.name" /></label>
      @if (dogForm.name().touched() && dogForm.name().invalid()) {
        <p class="error">Trois lettres minimum</p>
      }
      <label>Poids (kg) <input type="number" [formField]="dogForm.weight" /></label>
      @if (dogForm.weight().invalid()) {
        <p class="error">Trop léger pour un bouvier</p>
      }
      <button class="primary" [disabled]="dogForm().invalid()">Inscrire</button>
    </form>
  `,
})
export class RegisterForm {
  readonly registered = output<NewDog>();

  protected readonly dog = signal<NewDog>({ name: '', weight: 35 });
  protected readonly dogForm = form(this.dog, (dog) => {
    required(dog.name);
    minLength(dog.name, 3);
    min(dog.weight, 20);
  });

  protected submit(event: Event): void {
    event.preventDefault();
    this.registered.emit(this.dog());
    this.dogForm().reset({ name: '', weight: 35 });
  }
}
