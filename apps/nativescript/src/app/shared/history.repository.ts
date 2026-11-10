import { Injectable } from '@angular/core';
import { HistoryRepositoryPort, SessionRecord } from '@demo-workspace-cliwrap/shared-core';
import { mobileJsonStorage } from './mobile-storage';

const HISTORY_STORAGE_KEY = 'half-snatch-history';

@Injectable({ providedIn: 'root' })
export class MobileHistoryRepository implements HistoryRepositoryPort {
  load(): SessionRecord[] {
    try {
      const raw = mobileJsonStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save(records: SessionRecord[]): void {
    try { mobileJsonStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records)); } catch {}
  }

  clear(): void {
    try { mobileJsonStorage.removeItem(HISTORY_STORAGE_KEY); } catch {}
  }
}
