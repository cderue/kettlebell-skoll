import { Injectable } from '@angular/core';
import { DEFAULT_PROFILE, Profile, ProfileRepositoryPort } from '@demo-workspace-cliwrap/shared-core';
import { mobileJsonStorage } from './mobile-storage';

const PROFILE_STORAGE_KEY = 'half-snatch-profile';

@Injectable({ providedIn: 'root' })
export class MobileProfileRepository implements ProfileRepositoryPort {
  load(): Profile {
    const out: Profile = { ...DEFAULT_PROFILE };
    try {
      const raw = mobileJsonStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return out;
      const parsed = JSON.parse(raw) as Partial<Profile>;
      return { ...out, ...parsed };
    } catch {
      return out;
    }
  }

  save(profile: Profile): void {
    try { mobileJsonStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile)); } catch {}
  }
}
