import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/today/today').then((m) => m.TodayPage),
    title: 'Intake',
  },
  {
    path: 'add',
    loadComponent: () => import('./pages/add/add').then((m) => m.AddPage),
    title: 'Add a drink · Intake',
  },
  {
    path: 'history',
    loadComponent: () => import('./pages/history/history').then((m) => m.HistoryPage),
    title: 'History · Intake',
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
    title: 'Settings · Intake',
  },
  { path: '**', redirectTo: '' },
];
