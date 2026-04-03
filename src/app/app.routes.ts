import { Routes } from '@angular/router';
import { LayoutComponent } from './shared/components/layout/layout.component';

export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'anestesias',
        redirectTo: 'clinicas',
        pathMatch: 'full'
      },
      {
        path: 'faturamento',
        loadComponent: () => import('./pages/faturamento/faturamento.component').then(m => m.FaturamentoComponent)
      },
      {
        path: 'clinicas',
        loadComponent: () => import('./pages/clinicas/clinicas.component').then(m => m.ClinicasComponent)
      },
      {
        path: 'gastos',
        loadComponent: () => import('./pages/gastos/gastos.component').then(m => m.GastosComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
