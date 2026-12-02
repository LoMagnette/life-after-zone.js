import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'slides/1' },
  {
    path: 'slides/:n',
    loadComponent: () => import('./slides/slide-shell').then((m) => m.SlideShell),
  },
  // Une seule page de démo: le chenil (projects/chenil) en plein écran.
  {
    path: 'demo',
    loadComponent: () => import('./demo-page').then((m) => m.DemoPage),
  },
  { path: 'demo/:step', redirectTo: 'demo' },
  { path: '**', redirectTo: 'slides/1' },
];
