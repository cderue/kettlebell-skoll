import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'session', pathMatch: 'full' },
  {
    path: 'session',
    loadComponent: () =>
      import('./features/session/ui/session-page.component').then(m => m.SessionPageComponent),
  },
  {
    path: 'history',
    loadComponent: () =>
      import('./features/history/ui/history-page.component').then(m => m.HistoryPageComponent),
  },
  {
    path: 'plan',
    loadComponent: () =>
      import('./features/plan/ui/plan-page.component').then(m => m.PlanPageComponent),
  },
  {
    path: 'analysis',
    loadComponent: () =>
      import('./features/analysis/ui/analysis-page.component').then(m => m.AnalysisPageComponent),
  },
  {
    path: 'games',
    loadComponent: () =>
      import('./features/games/ui/games-page.component').then(m => m.GamesPageComponent),
  },
  {
    path: 'sync',
    loadComponent: () =>
      import('./features/sync/ui/sync-page.component').then(m => m.SyncPageComponent),
  },
  {
    path: 'profile',
    loadComponent: () =>
      import('./features/profile/ui/profile-page.component').then(m => m.ProfilePageComponent),
  },
  {
    path: 'recordings',
    loadComponent: () =>
      import('./features/recordings/ui/recordings-page.component').then(m => m.RecordingsPageComponent),
  },
  {
    path: 'settings',
    loadComponent: () =>
      import('./features/settings/ui/settings-page.component').then(m => m.SettingsPageComponent),
  },
  {
    path: 'remote/:peerId',
    loadComponent: () =>
      import('./features/remote/ui/remote-camera-page.component').then(m => m.RemoteCameraPageComponent),
  },
  { path: '**', redirectTo: 'session' },
];
