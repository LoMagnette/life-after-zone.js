import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  input,
  Input,
  model,
  output,
  Output,
} from '@angular/core';

@Component({
  selector: 'app-search-box',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <input #box placeholder="Chercher un bouvier…" [value]="query()" (input)="search(box.value)" />
    @if (query) {
      <button class="clear" title="Effacer" (click)="search('')">×</button>
    }
  `,
})
export class SearchBox {
  query = model<string>('');

  protected search(value: string): void {
    this.query.set(value);
  }
}
