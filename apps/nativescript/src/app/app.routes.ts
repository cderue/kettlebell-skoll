import { Routes } from '@angular/router';
import { HomePageComponent } from './pages/home-page.component';
import { SessionPageComponent } from './pages/session-page.component';
import { HistoryPageComponent } from './pages/history-page.component';
import { SettingsPageComponent } from './pages/settings-page.component';
import { ProfilePageComponent } from './pages/profile-page.component';
import { PlanPageComponent } from './pages/plan-page.component';

export const appRoutes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'session', component: SessionPageComponent },
  { path: 'history', component: HistoryPageComponent },
  { path: 'plan', component: PlanPageComponent },
  { path: 'settings', component: SettingsPageComponent },
  { path: 'profile', component: ProfilePageComponent },
  { path: '**', redirectTo: '' },
];
