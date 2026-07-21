import { ApplicationConfig, importProvidersFrom } from '@angular/core';
import { NativeScriptRouterModule } from '@nativescript/angular';
import { appRoutes } from './app.routes';
import { HistoryRepositoryPort, PlanRepositoryPort, ProfileRepositoryPort, SessionPreferencesRepositoryPort, SettingsRepositoryPort } from '@demo-workspace-cliwrap/shared-core';
import { MobileHistoryRepository } from './shared/history.repository';
import { MobilePlanRepository } from './shared/plan.repository';
import { MobileProfileRepository } from './shared/profile.repository';
import { MobileSessionPreferencesRepository } from './shared/session-preferences.repository';
import { MobileSettingsRepository } from './shared/settings.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    importProvidersFrom(NativeScriptRouterModule.forRoot(appRoutes)),
    { provide: SettingsRepositoryPort, useClass: MobileSettingsRepository },
    { provide: HistoryRepositoryPort, useClass: MobileHistoryRepository },
    { provide: PlanRepositoryPort, useClass: MobilePlanRepository },
    { provide: ProfileRepositoryPort, useClass: MobileProfileRepository },
    { provide: SessionPreferencesRepositoryPort, useClass: MobileSessionPreferencesRepository },
  ],
};
