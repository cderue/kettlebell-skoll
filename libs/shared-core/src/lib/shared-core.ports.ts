import { AppSettings, PlannedSession, Profile, SessionPreferences, SessionRecord } from './shared-core.models';

export abstract class SettingsRepositoryPort {
  abstract load(): AppSettings;
  abstract save(settings: AppSettings): void;
}

export abstract class HistoryRepositoryPort {
  abstract load(): SessionRecord[];
  abstract save(records: SessionRecord[]): void;
  abstract clear(): void;
}

export abstract class PlanRepositoryPort {
  abstract load(): PlannedSession[];
  abstract save(sessions: PlannedSession[]): void;
}

export abstract class ProfileRepositoryPort {
  abstract load(): Profile;
  abstract save(profile: Profile): void;
}

export abstract class SessionPreferencesRepositoryPort {
  abstract load(): SessionPreferences;
  abstract save(preferences: SessionPreferences): void;
}
