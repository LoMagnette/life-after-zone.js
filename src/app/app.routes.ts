import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'slides/1' },
  {
    path: 'slides/:n',
    loadComponent: () => import('./slides/slide-shell').then((m) => m.SlideShell),
  },
  {
    path: 'demo/:step',
    loadComponent: () => import('./demo/demo-shell').then((m) => m.DemoShell),
  },
  { path: '**', redirectTo: 'slides/1' },
];
