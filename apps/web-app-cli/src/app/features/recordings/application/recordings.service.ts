import { Injectable, inject, signal } from '@angular/core';
import { RecordingsRepository } from '../infrastructure/recordings.repository';
import { MAX_RECORDINGS, Recording, RecordingMetadata, pruneRecordings } from '../domain/recording';

@Injectable({ providedIn: 'root' })
export class RecordingsService {
  private readonly repo = inject(RecordingsRepository);

  readonly recordings = signal<RecordingMetadata[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.repo.listMetadata();
      this.recordings.set(list);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    } finally {
      this.loading.set(false);
    }
  }

  async add(recording: Recording): Promise<void> {
    try {
      await this.repo.add(recording);
      const next = pruneRecordings(
        [...this.recordings(), {
          id: recording.id,
          startedAt: recording.startedAt,
          durationMs: recording.durationMs,
          mimeType: recording.mimeType,
          sizeBytes: recording.sizeBytes,
        }],
        MAX_RECORDINGS,
      );
      const keptIds = new Set(next.map(r => r.id));
      const dropped = this.recordings()
        .concat({
          id: recording.id,
          startedAt: recording.startedAt,
          durationMs: recording.durationMs,
          mimeType: recording.mimeType,
          sizeBytes: recording.sizeBytes,
        })
        .filter(r => !keptIds.has(r.id));
      for (const r of dropped) {
        try { await this.repo.delete(r.id); } catch { /* swallow */ }
      }
      this.recordings.set(next);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.repo.delete(id);
      this.recordings.update(list => list.filter(r => r.id !== id));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    }
  }

  async clear(): Promise<void> {
    try {
      await this.repo.clear();
      this.recordings.set([]);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    }
  }

  async getBlobUrl(id: string): Promise<string | null> {
    try {
      const blob = await this.repo.getBlob(id);
      return blob ? URL.createObjectURL(blob) : null;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      return null;
    }
  }
}
