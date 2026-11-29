import { Routes } from '@angular/router';

/** Read-only family access (US14), for farmers and advisors alike. */
export const FAMILY_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./family-plots').then((m) => m.FamilyPlots) },
  {
    path: ':id',
    data: { breadcrumb: 'plots.detail' },
    loadComponent: () => import('./family-plot-detail').then((m) => m.FamilyPlotDetail),
  },
];
