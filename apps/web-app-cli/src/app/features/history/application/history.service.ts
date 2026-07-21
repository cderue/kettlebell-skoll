import { Injectable, computed, inject, signal } from '@angular/core';
import { MAX_HISTORY_ENTRIES, SessionRecord } from '../domain/session-record';
import { HistoryRepository } from '../infrastructure/history.repository';

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly repo = inject(HistoryRepository);
  readonly history = signal<SessionRecord[]>(this.repo.load());

  readonly recent = computed(() => this.history().slice(0, 5));
  readonly totalReps = computed(() => this.history().reduce((sum, s) => sum + s.reps, 0));
  readonly totalDurationSeconds = computed(() => this.history().reduce((sum, s) => sum + s.durationSeconds, 0));
  readonly averageRate = computed(() => {
    const total = this.totalDurationSeconds();
    if (total <= 0) return 0;
    return Math.round((this.totalReps() / total) * 600) / 10;
  });

  add(record: SessionRecord): void {
    const updated = [record, ...this.history()].slice(0, MAX_HISTORY_ENTRIES);
    this.history.set(updated);
    this.repo.save(updated);
  }

  /**
   * Updates a subset of editable fields on a stored session and recomputes
   * derived stats (per-minute buckets, min/mean/max RPM) from the new rep
   * count. Other fields (date, duration, side, ...) are preserved.
   */
  update(
    id: string,
    edits: { reps: number; failedReps: number; kettlebellKg?: number; kettlebellCount?: 1 | 2 },
  ): void {
    const list = this.history();
    const idx = list.findIndex(s => s.id === id);
    if (idx < 0) return;
    const original = list[idx];
    const recomputed = recomputeFromReps(original, edits.reps);
    const next: SessionRecord = {
      ...original,
      ...recomputed,
      reps: Math.max(0, Math.floor(edits.reps)),
      failedReps: Math.max(0, Math.floor(edits.failedReps)),
      kettlebellKg: edits.kettlebellKg !== undefined ? edits.kettlebellKg : original.kettlebellKg,
      kettlebellCount: edits.kettlebellCount !== undefined ? edits.kettlebellCount : original.kettlebellCount,
    };
    const copy = list.slice();
    copy[idx] = next;
    this.history.set(copy);
    this.repo.save(copy);
  }

  delete(id: string): void {
    const next = this.history().filter(s => s.id !== id);
    this.history.set(next);
    this.repo.save(next);
  }

  clear(): void {
    this.history.set([]);
    this.repo.clear();
  }

  /**
   * Replace the entire history (used by the Sync feature after merging
   * local + remote records). Persists immediately.
   */
  setAll(records: SessionRecord[]): void {
    const capped = records.slice(0, MAX_HISTORY_ENTRIES);
    this.history.set(capped);
    this.repo.save(capped);
  }

  sessionRate(s: SessionRecord): number {
    if (s.durationSeconds <= 0) return 0;
    return Math.round((s.reps / s.durationSeconds) * 600) / 10;
  }
}

/**
 * Recomputes per-minute distribution and rpm stats when rep count changes.
 * Strategy:
 *  - If the record had per-minute buckets, scale them proportionally to the
 *    new rep count and round, then adjust the last bucket so the sum matches.
 *  - If buckets exist but old reps were 0, distribute the new reps as evenly
 *    as possible across the buckets.
 *  - If no buckets exist, only meanRpm is recomputed from reps/duration.
 */
function recomputeFromReps(
  original: SessionRecord,
  newRepsRaw: number,
): Pick<SessionRecord, 'repsPerMinute' | 'minRpm' | 'maxRpm' | 'meanRpm'> {
  const newReps = Math.max(0, Math.floor(newRepsRaw));
  const buckets = original.repsPerMinute;
  let scaled: number[] | undefined;

  if (buckets && buckets.length > 0) {
    const oldTotal = buckets.reduce((a, b) => a + b, 0);
    if (oldTotal > 0) {
      scaled = buckets.map(n => Math.round((n / oldTotal) * newReps));
    } else {
      const base = Math.floor(newReps / buckets.length);
      const remainder = newReps - base * buckets.length;
      scaled = buckets.map((_, i) => base + (i < remainder ? 1 : 0));
    }
    // Reconcile rounding so the bucket sum exactly equals newReps.
    let diff = newReps - scaled.reduce((a, b) => a + b, 0);
    let safety = scaled.length * 4 + 4;
    let i = scaled.length - 1;
    while (diff !== 0 && safety-- > 0) {
      const adj = diff > 0 ? 1 : -1;
      if (scaled[i] + adj >= 0) {
        scaled[i] += adj;
        diff -= adj;
      }
      i = i > 0 ? i - 1 : scaled.length - 1;
    }
  }

  // meanRpm is always derivable from the (new) total reps and the recorded
  // duration of the session — regardless of whether per-minute buckets exist.
  const meanRpm = original.durationSeconds > 0
    ? Math.round((newReps / original.durationSeconds) * 60)
    : undefined;

  if (scaled && scaled.length > 0) {
    return {
      repsPerMinute: scaled,
      minRpm: Math.min(...scaled),
      maxRpm: Math.max(...scaled),
      meanRpm,
    };
  }

  // No per-minute breakdown available: fall back to the session-wide rate as
  // the only honest estimate for min/avg/max.
  return {
    repsPerMinute: original.repsPerMinute,
    minRpm: meanRpm,
    maxRpm: meanRpm,
    meanRpm,
  };
}
