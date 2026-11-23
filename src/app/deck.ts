import { Injectable, signal } from '@angular/core';

/** État partagé entre les slides et les démos (pour revenir là où on était). */
@Injectable({ providedIn: 'root' })
export class Deck {
  readonly lastSlide = signal(1);
}
