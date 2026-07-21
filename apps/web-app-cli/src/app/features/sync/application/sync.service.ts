import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { HistoryService } from '../../history/application/history.service';
import { SessionRecord, MAX_HISTORY_ENTRIES } from '../../history/domain/session-record';
import { SyncApiClient } from '../infrastructure/sync-api.client';
import { SyncResult } from '../domain/sync-result';

const BASE_URL_KEY = 'half-snatch-sync-base-url';
const LAST_SYNC_KEY = 'half-snatch-sync-last-at';
const DEFAULT_BASE_URL = 'http://localhost:3001';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly history = inject(HistoryService);
  private readonly api = inject(SyncApiClient);

  readonly baseUrl = signal<string>(this.loadBaseUrl());
  readonly status = signal<SyncStatus>('idle');
  readonly errorMessage = signal<string>('');
  readonly lastResult = signal<SyncResult | null>(null);
  readonly lastSyncAt = signal<string | null>(this.loadLastSyncAt());

  readonly canSync = computed(() => this.status() !== 'syncing' && this.baseUrl().trim().length > 0);

  constructor() {
    effect(() => {
      const url = this.baseUrl();
      try { localStorage.setItem(BASE_URL_KEY, url); } catch {}
    });
    effect(() => {
      const at = this.lastSyncAt();
      try {
        if (at) localStorage.setItem(LAST_SYNC_KEY, at);
        else localStorage.removeItem(LAST_SYNC_KEY);
      } catch {}
    });
  }

  setBaseUrl(url: string): void {
    this.baseUrl.set(url);
  }

  async sync(): Promise<void> {
    if (!this.canSync()) return;
    this.status.set('syncing');
    this.errorMessage.set('');
    try {
      const localBefore = this.history.history();
      const localIds = new Set(localBefore.map(r => r.id));
      const response = await this.api.sync(this.baseUrl().trim(), localBefore);

      // Merge: server response is the canonical merged set. Replace local cache.
      const merged = mergeAndSort(response.sessions);
      this.history.setAll(merged);

      const pulled = merged.filter(r => !localIds.has(r.id)).length;
      const syncedAt = new Date().toISOString();
      this.lastSyncAt.set(syncedAt);
      this.lastResult.set({
        pushed: response.pushed,
        pulled,
        total: response.total,
        syncedAt,
      });
      this.status.set('success');
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : String(err));
      this.status.set('error');
    }
  }

  private loadBaseUrl(): string {
    try {
      return localStorage.getItem(BASE_URL_KEY) || DEFAULT_BASE_URL;
    } catch {
      return DEFAULT_BASE_URL;
    }
  }

  private loadLastSyncAt(): string | null {
    try {
      return localStorage.getItem(LAST_SYNC_KEY);
    } catch {
      return null;
    }
  }
}

function mergeAndSort(records: SessionRecord[]): SessionRecord[] {
  const byId = new Map<string, SessionRecord>();
  for (const r of records) {
    if (r && typeof r.id === 'string') byId.set(r.id, r);
  }
  return [...byId.values()]
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, MAX_HISTORY_ENTRIES);
}
