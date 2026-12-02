import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { Dog, portrait } from './dog';
import { RenderCounter } from './render-counter';

@Component({
  selector: 'app-dog-card',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <article class="card dog">
      <img [src]="portrait(dog)" alt="" />
      <h3>{{ dog.name }}</h3>
      <p>{{ dog.trait }}</p>
      <button (click)="bone.emit()">🦴 {{ bones }}</button>
      <small>rendus : <b #count></b>{{ renders.touch(count) }}</small>
    </article>
  `,
})
export class DogCard {
  @Input({ required: true }) dog!: Dog;
  @Input() bones = 0;
  @Output() bone = new EventEmitter<void>();

  protected readonly portrait = portrait;
  protected readonly renders = new RenderCounter();
}
