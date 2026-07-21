import { Injectable, inject, signal } from '@angular/core';
import { RECORDING_DURATION_MS, RECORDING_INTERVAL_MS, Recording } from '../domain/recording';
import { RecordingsService } from './recordings.service';

const PREFERRED_MIME_TYPES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp8',
  'video/webm',
];

function pickMimeType(): string {
  const MR: typeof MediaRecorder | undefined = (globalThis as any).MediaRecorder;
  if (!MR || typeof MR.isTypeSupported !== 'function') return '';
  for (const type of PREFERRED_MIME_TYPES) {
    if (MR.isTypeSupported(type)) return type;
  }
  return '';
}

function makeId(): string {
  const c: any = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

@Injectable({ providedIn: 'root' })
export class VideoRecorderService {
  private readonly recordings = inject(RecordingsService);

  readonly active = signal(false);
  readonly recording = signal(false);
  readonly cycleCount = signal(0);
  readonly lastError = signal<string | null>(null);

  private stream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private stopTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private chunks: Blob[] = [];
  private currentStartedAt = 0;
  private currentMimeType = '';

  startCycle(stream: MediaStream): void {
    if (this.active()) return;
    if (typeof (globalThis as any).MediaRecorder === 'undefined') {
      this.lastError.set('MediaRecorder is not supported in this browser.');
      return;
    }
    this.stream = stream;
    this.active.set(true);
    this.lastError.set(null);
    this.startSingleRecording();
    this.intervalId = setInterval(
      () => this.startSingleRecording(),
      RECORDING_INTERVAL_MS,
    );
  }

  stopCycle(): void {
    if (!this.active()) return;
    this.active.set(false);
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.stopTimeoutId !== null) {
      clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try { this.mediaRecorder.stop(); } catch { /* swallow */ }
    }
    this.stream = null;
  }

  private startSingleRecording(): void {
    if (!this.stream || this.recording()) return;
    const mimeType = pickMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(this.stream, { mimeType })
        : new MediaRecorder(this.stream);
    } catch (err) {
      this.lastError.set(err instanceof Error ? err.message : String(err));
      return;
    }
    this.mediaRecorder = recorder;
    this.chunks = [];
    this.currentStartedAt = Date.now();
    this.currentMimeType = recorder.mimeType || mimeType || 'video/webm';

    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: this.currentMimeType });
      this.chunks = [];
      const startedAt = this.currentStartedAt;
      const durationMs = Date.now() - startedAt;
      this.recording.set(false);
      if (blob.size === 0) return;
      const recording: Recording = {
        id: makeId(),
        startedAt,
        durationMs,
        mimeType: this.currentMimeType,
        sizeBytes: blob.size,
        blob,
      };
      this.cycleCount.update(n => n + 1);
      void this.recordings.add(recording);
    };
    recorder.onerror = (e: Event) => {
      const msg = (e as any)?.error?.message ?? 'MediaRecorder error';
      this.lastError.set(msg);
    };

    try {
      recorder.start();
      this.recording.set(true);
    } catch (err) {
      this.lastError.set(err instanceof Error ? err.message : String(err));
      return;
    }

    this.stopTimeoutId = setTimeout(() => {
      this.stopTimeoutId = null;
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        try { this.mediaRecorder.stop(); } catch { /* swallow */ }
      }
    }, RECORDING_DURATION_MS);
  }
}
