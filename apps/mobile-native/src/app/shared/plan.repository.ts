import { Injectable } from '@angular/core';
import { PlanRepositoryPort, PlannedSession } from '@demo-workspace-cliwrap/shared-core';
import { mobileJsonStorage } from './mobile-storage';

const PLAN_STORAGE_KEY = 'half-snatch-plan';

@Injectable({ providedIn: 'root' })
export class MobilePlanRepository implements PlanRepositoryPort {
  load(): PlannedSession[] {
    try {
      const raw = mobileJsonStorage.getItem(PLAN_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save(sessions: PlannedSession[]): void {
    try { mobileJsonStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(sessions)); } catch {}
  }
}
