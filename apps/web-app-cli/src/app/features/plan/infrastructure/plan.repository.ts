import { Injectable } from '@angular/core';
import { PlannedSession } from '../domain/planned-session';

const PLAN_STORAGE_KEY = 'half-snatch-plan';

@Injectable({ providedIn: 'root' })
export class PlanRepository {
  load(): PlannedSession[] {
    try {
      const raw = localStorage.getItem(PLAN_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save(sessions: PlannedSession[]): void {
    try {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(sessions));
    } catch {}
  }
}
