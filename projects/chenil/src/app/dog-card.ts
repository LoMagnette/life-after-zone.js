import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  input,
  Input,
  output,
  Output,
} from '@angular/core';
import { Dog, portrait } from './dog';
import { RenderCounter } from './render-counter';

@Component({
  selector: 'app-dog-card',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <article class="card dog">
      <img [src]="portrait(dog())" alt="" />
      <h3>{{ dog().name }}</h3>
      <p>{{ dog().trait }}</p>
      <button (click)="bone.emit()">🦴 {{ bones }}</button>
      <small>rendus : <b #count></b>{{ renders.touch(count) }}</small>
    </article>
  `,
})
export class DogCard {
  dog = input.required<Dog>();
  bones = input(0);
  bone = output<void>();

  protected readonly portrait = portrait;
  protected readonly renders = new RenderCounter();
}
