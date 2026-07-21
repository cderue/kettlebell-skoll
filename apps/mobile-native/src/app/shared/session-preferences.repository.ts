import { Injectable } from '@angular/core';
import { DEFAULT_SESSION_PREFERENCES, SessionPreferences, SessionPreferencesRepositoryPort } from '@demo-workspace-cliwrap/shared-core';
import { mobileJsonStorage } from './mobile-storage';

const SESSION_PREFS_STORAGE_KEY = 'half-snatch-session-prefs';

@Injectable({ providedIn: 'root' })
export class MobileSessionPreferencesRepository implements SessionPreferencesRepositoryPort {
  load(): SessionPreferences {
    const out: SessionPreferences = { ...DEFAULT_SESSION_PREFERENCES };
    try {
      const raw = mobileJsonStorage.getItem(SESSION_PREFS_STORAGE_KEY);
      if (!raw) return out;
      const parsed = JSON.parse(raw) as Partial<SessionPreferences>;
      return { ...out, ...parsed };
    } catch {
      return out;
    }
  }

  save(preferences: SessionPreferences): void {
    try { mobileJsonStorage.setItem(SESSION_PREFS_STORAGE_KEY, JSON.stringify(preferences)); } catch {}
  }
}
