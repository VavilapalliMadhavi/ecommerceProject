import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'products' },

  {
    path: 'products',
    loadComponent: () =>
      import('./components/plp/plp.component').then((m) => m.PlpComponent),
  },
  {
    path: 'products/:id',
    loadComponent: () =>
      import('./components/pdp/pdp.component').then((m) => m.PdpComponent),
  },
  {
    path: 'cart',
    loadComponent: () =>
      import('./components/cart/cart.component').then((m) => m.CartComponent),
  },

  { path: '**', redirectTo: 'products' },
];
