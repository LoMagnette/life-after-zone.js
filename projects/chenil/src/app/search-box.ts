import { ChangeDetectionStrategy, Component, model } from '@angular/core';

@Component({
  selector: 'app-search-box',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <input #box placeholder="Chercher un bouvier…" [value]="query()" (input)="query.set(box.value)" />
    @if (query()) {
      <button class="clear" title="Effacer" (click)="query.set('')">×</button>
    }
  `,
})
export class SearchBox {
  readonly query = model('');
}
