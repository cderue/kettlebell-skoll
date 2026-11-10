import { Injectable, computed, inject, signal } from '@angular/core';
import { SessionRecord } from '../domain/session-record';
import { SyncApiClient } from '../../sync/infrastructure/sync-api.client';
import { SyncService } from '../../sync/application/sync.service';

export type RemoteHistoryStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Read-only view of the history stored on the backend.
 * Lives in the history feature's application layer because the UI it serves
 * (HistoryPage) belongs to history; it depends on the sync feature's
 * infrastructure to reach the API and on SyncService for the base URL.
 */
@Injectable({ providedIn: 'root' })
export class RemoteHistoryService {
  private readonly api = inject(SyncApiClient);
  private readonly syncService = inject(SyncService);

  readonly status = signal<RemoteHistoryStatus>('idle');
  readonly errorMessage = signal<string>('');
  readonly records = signal<SessionRecord[]>([]);
  readonly lastFetchedAt = signal<string | null>(null);

  readonly totalReps = computed(() => this.records().reduce((s, r) => s + (r.reps ?? 0), 0));
  readonly totalDurationSeconds = computed(() => this.records().reduce((s, r) => s + (r.durationSeconds ?? 0), 0));
  readonly averageRate = computed(() => {
    const total = this.totalDurationSeconds();
    if (total <= 0) return 0;
    return Math.round((this.totalReps() / total) * 600) / 10;
  });

  async refresh(): Promise<void> {
    if (this.status() === 'loading') return;
    this.status.set('loading');
    this.errorMessage.set('');
    try {
      const baseUrl = this.syncService.baseUrl().trim();
      if (!baseUrl) throw new Error('Backend URL is not configured');
      const sessions = await this.api.fetchAll(baseUrl);
      const sorted = [...sessions].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
      this.records.set(sorted);
      this.lastFetchedAt.set(new Date().toISOString());
      this.status.set('success');
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : String(err));
      this.status.set('error');
    }
  }

  sessionRate(s: SessionRecord): number {
    if (!s.durationSeconds || s.durationSeconds <= 0) return 0;
    return Math.round((s.reps / s.durationSeconds) * 600) / 10;
  }
}
