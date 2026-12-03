import { Component, model } from '@angular/core';

@Component({
  selector: 'app-search-box',
  template: `
    <input
      #box
      placeholder="Chercher un bouvier…"
      [value]="query()"
      (input)="query.set(box.value)"
    />
    @if (query()) {
      <button class="clear" title="Effacer" (click)="query.set('')">×</button>
    }
  `,
})
export class SearchBox {
  query = model('');

  protected search(value: string): void {
    this.query.set(value);
  }
}
