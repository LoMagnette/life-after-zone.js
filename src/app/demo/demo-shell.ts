import { Component, Type, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgComponentOutlet } from '@angular/common';
import { Deck } from '../deck';
import { Step1TimeoutTrap } from './steps/step1-timeout-trap';
import { Step2RenderCounter } from './steps/step2-render-counter';
import { Step3Resource } from './steps/step3-resource';
import { Step4SignalForm } from './steps/step4-signal-form';

const STEPS: { title: string; component: Type<unknown> }[] = [
  { title: 'Ça aboie', component: Step1TimeoutTrap },
  { title: 'Les cartes', component: Step2RenderCounter },
  { title: 'Les données', component: Step3Resource },
  { title: "L'inscription", component: Step4SignalForm },
];

@Component({
  selector: 'app-demo-shell',
  imports: [RouterLink, NgComponentOutlet],
  host: { '(document:keydown)': 'onKey($event)' },
  styleUrl: './demo-shell.scss',
  template: `
    <header>
      <a class="back" [routerLink]="['/slides', deck.lastSlide()]">← slides (S)</a>
      <nav aria-label="Étapes de la démo">
        @for (s of steps; track s.title; let i = $index) {
          <a [routerLink]="['/demo', i + 1]" [class.current]="i === index()">
            <span>{{ i + 1 }}</span> {{ s.title }}
          </a>
        }
      </nav>
    </header>
    <main>
      <ng-container *ngComponentOutlet="current().component" />
    </main>
  `,
})
export class DemoShell {
  protected readonly deck = inject(Deck);
  private readonly router = inject(Router);

  readonly step = input.required<string>();

  protected readonly steps = STEPS;
  protected readonly index = computed(() => {
    const n = Number.parseInt(this.step(), 10);
    return Number.isNaN(n) ? 0 : Math.min(Math.max(n - 1, 0), STEPS.length - 1);
  });
  protected readonly current = computed(() => STEPS[this.index()]);

  protected onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (e.key === 's' || e.key === 'S' || e.key === 'd' || e.key === 'D') {
      void this.router.navigate(['/slides', this.deck.lastSlide()]);
    }
  }
}
