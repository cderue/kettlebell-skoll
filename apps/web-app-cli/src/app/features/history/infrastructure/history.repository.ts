import { Injectable } from '@angular/core';
import { SessionRecord } from '../domain/session-record';

const HISTORY_STORAGE_KEY = 'half-snatch-history';

@Injectable({ providedIn: 'root' })
export class HistoryRepository {
  load(): SessionRecord[] {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save(records: SessionRecord[]): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records));
    } catch {}
  }

  clear(): void {
    try { localStorage.removeItem(HISTORY_STORAGE_KEY); } catch {}
  }
}
