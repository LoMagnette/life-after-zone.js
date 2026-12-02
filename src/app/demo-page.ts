import { Component, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Deck } from './deck';

/**
 * Adresse de la démo live: l'app « Le Chenil » (projects/chenil), lancée en même temps que le deck par `npm start`.
 * C'est une app à part: elle démarre avec zone.js et devient zoneless au fil des étapes (commits chenil-0 … 9),
 * ce que le deck, lui-même zoneless, ne pourrait pas montrer.
 */
export const DEMO_URL = 'http://localhost:4201';

/** Une seule page de démo: le chenil en plein écran. D depuis les slides, S (ou ←) pour y revenir. */
@Component({
  selector: 'app-demo-page',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <header>
      <button class="back" (click)="back()">← slides <kbd>S</kbd></button>
      <span class="title">🐾 Démo live : le chenil</span>
      <span class="hint">pas de page ? relancer <code>npm start</code> · <a [href]="url" target="_blank" rel="noopener">ouvrir à part ↗</a></span>
    </header>
    <iframe [src]="src" title="Démo live : le chenil"></iframe>
  `,
  styles: `
    :host { position: fixed; inset: 0; display: flex; flex-direction: column; background: #e7ddf3; }
    header {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      padding: 0.5rem 1.2rem;
      font: 600 1rem var(--sans);
      color: #1d1220;
      background: #fbf6ea;
      border-bottom: 0.15rem solid #1d1220;
    }
    .back { padding: 0; font: inherit; font-weight: 700; color: #1d1220; background: none; border: 0; cursor: pointer; }
    kbd { padding: 0 0.35rem; font: 600 0.85rem var(--mono); border: 0.1rem solid #1d1220; border-radius: 0.25rem; }
    .title { font-weight: 700; }
    .hint { margin-left: auto; color: #6b5d78; a { color: inherit; } }
    code { font-family: var(--mono); }
    iframe { flex: 1; width: 100%; border: 0; background: #e7ddf3; }
  `,
})
export class DemoPage {
  protected readonly deck = inject(Deck);
  private readonly router = inject(Router);
  protected readonly url = DEMO_URL;
  // Une adresse fixe, écrite dans le code: on peut la déclarer sûre pour une iframe.
  protected readonly src = inject(DomSanitizer).bypassSecurityTrustResourceUrl(DEMO_URL);

  /** S ou D: retour aux slides. (Quand le focus est dans la démo, ses touches lui appartiennent: cliquer « ← slides ».) */
  protected onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (['s', 'S', 'd', 'D'].includes(e.key)) this.back();
  }

  /** Retour à la slide où on était, en fondu comme à l'aller. */
  protected back(): void {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('crossfade');
    void this.router.navigate(['/slides', this.deck.lastSlide()]);
  }
}
