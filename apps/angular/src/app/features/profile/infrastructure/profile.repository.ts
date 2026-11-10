import { Injectable } from '@angular/core';
import { DEFAULT_PROFILE, Gender, UserProfile } from '../domain/profile';

const PROFILE_STORAGE_KEY = 'half-snatch-profile';

const VALID_GENDERS: Gender[] = ['unspecified', 'female', 'male', 'other'];

@Injectable({ providedIn: 'root' })
export class ProfileRepository {
  load(): UserProfile {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProfile>;
        return {
          firstName: typeof parsed.firstName === 'string' ? parsed.firstName : '',
          lastName: typeof parsed.lastName === 'string' ? parsed.lastName : '',
          email: typeof parsed.email === 'string' ? parsed.email : '',
          phone: typeof parsed.phone === 'string' ? parsed.phone : '',
          birthDate: typeof parsed.birthDate === 'string' ? parsed.birthDate : '',
          gender: VALID_GENDERS.includes(parsed.gender as Gender) ? (parsed.gender as Gender) : 'unspecified',
          heightCm: this.num(parsed.heightCm),
          weightKg: this.num(parsed.weightKg),
          bodyFatPct: this.num(parsed.bodyFatPct),
          weeklySessionsTarget: this.num(parsed.weeklySessionsTarget),
          repsPerSessionTarget: this.num(parsed.repsPerSessionTarget),
          weeklyRepsTarget: this.num(parsed.weeklyRepsTarget),
          kettlebellWeightKg: this.num(parsed.kettlebellWeightKg),
          goalTargetDate: typeof parsed.goalTargetDate === 'string' ? parsed.goalTargetDate : '',
          goalDescription: typeof parsed.goalDescription === 'string' ? parsed.goalDescription : '',
        };
      }
    } catch {}
    return { ...DEFAULT_PROFILE };
  }

  save(profile: UserProfile): void {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {}
  }

  private num(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    return isFinite(n) ? n : null;
  }
}
