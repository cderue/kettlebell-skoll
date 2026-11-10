import { Injectable } from '@angular/core';
import { SessionFormat } from '../application/live-session.service';

const SESSION_PREFERENCES_STORAGE_KEY = 'half-snatch-session-preferences';

export interface SessionPreferences {
  sessionFormat: SessionFormat;
  amrapMinutes: number;
  emomMinutes: number;
  emomWorkSeconds: number;
  forTimeTimeCapMinutes: number;
  forTimeTargetReps: number;
  tabataRounds: number;
  tabataWorkSeconds: number;
  tabataRestSeconds: number;
  goal: number;
}

export const DEFAULT_SESSION_PREFERENCES: SessionPreferences = {
  sessionFormat: 'amrap',
  amrapMinutes: 12,
  emomMinutes: 12,
  emomWorkSeconds: 40,
  forTimeTimeCapMinutes: 15,
  forTimeTargetReps: 100,
  tabataRounds: 8,
  tabataWorkSeconds: 20,
  tabataRestSeconds: 10,
  goal: 20,
};

@Injectable({ providedIn: 'root' })
export class SessionPreferencesRepository {
  load(): SessionPreferences {
    const out: SessionPreferences = { ...DEFAULT_SESSION_PREFERENCES };
    try {
      const raw = localStorage.getItem(SESSION_PREFERENCES_STORAGE_KEY);
      if (!raw) return out;
      const parsed = JSON.parse(raw) as Partial<SessionPreferences>;
      if (parsed.sessionFormat === 'amrap' || parsed.sessionFormat === 'emom' || parsed.sessionFormat === 'for-time' || parsed.sessionFormat === 'tabata') {
        out.sessionFormat = parsed.sessionFormat;
      }
      out.amrapMinutes = this.int(parsed.amrapMinutes, 1, 180, out.amrapMinutes);
      out.emomMinutes = this.int(parsed.emomMinutes, 1, 180, out.emomMinutes);
      out.emomWorkSeconds = this.int(parsed.emomWorkSeconds, 1, 59, out.emomWorkSeconds);
      out.forTimeTimeCapMinutes = this.int(parsed.forTimeTimeCapMinutes, 1, 180, out.forTimeTimeCapMinutes);
      out.forTimeTargetReps = this.int(parsed.forTimeTargetReps, 1, 1000, out.forTimeTargetReps);
      out.tabataRounds = this.int(parsed.tabataRounds, 1, 60, out.tabataRounds);
      out.tabataWorkSeconds = this.int(parsed.tabataWorkSeconds, 1, 60, out.tabataWorkSeconds);
      out.tabataRestSeconds = this.int(parsed.tabataRestSeconds, 0, 60, out.tabataRestSeconds);
      out.goal = this.int(parsed.goal, 1, 1000, out.goal);
    } catch {}
    return out;
  }

  save(prefs: SessionPreferences): void {
    try {
      localStorage.setItem(SESSION_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }

  private int(value: unknown, min: number, max: number, fallback: number): number {
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }
}