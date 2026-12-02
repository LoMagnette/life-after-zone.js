import { ChangeDetectionStrategy, Component, EventEmitter, Output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NewDog } from './dog';

@Component({
  selector: 'app-register-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <h2>Inscrire un bouvier</h2>
      <label>Nom <input formControlName="name" /></label>
      @if (form.controls.name.touched && form.controls.name.invalid) {
        <p class="error">Trois lettres minimum</p>
      }
      <label>Poids (kg) <input type="number" formControlName="weight" /></label>
      @if (form.controls.weight.invalid) {
        <p class="error">Trop léger pour un bouvier</p>
      }
      <button class="primary" [disabled]="form.invalid">Inscrire</button>
    </form>
  `,
})
export class RegisterForm {
  @Output() registered = new EventEmitter<NewDog>();

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
    weight: new FormControl(35, { nonNullable: true, validators: [Validators.min(20)] }),
  });

  protected submit(): void {
    this.registered.emit(this.form.getRawValue());
    this.form.reset();
  }
}
