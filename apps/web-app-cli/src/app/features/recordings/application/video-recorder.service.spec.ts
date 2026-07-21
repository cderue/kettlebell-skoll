import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Recording } from '../domain/recording';
import { RecordingsRepository } from '../infrastructure/recordings.repository';
import { RecordingsService } from './recordings.service';
import { VideoRecorderService } from './video-recorder.service';

class InMemoryRepo {
  added: Recording[] = [];
  async listMetadata() { return this.added.map(({ blob: _b, ...m }) => m); }
  async getBlob(id: string) { return this.added.find(r => r.id === id)?.blob ?? null; }
  async add(r: Recording) { this.added.push(r); }
  async delete(id: string) { this.added = this.added.filter(r => r.id !== id); }
  async clear() { this.added = []; }
}

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported() { return true; }
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  mimeType = 'video/webm';
  ondataavailable: ((e: any) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  constructor(_stream: any, _opts?: any) { FakeMediaRecorder.instances.push(this); }
  start() { this.state = 'recording'; }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['x'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

describe('VideoRecorderService cycle', () => {
  let repo: InMemoryRepo;
  let service: VideoRecorderService;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeMediaRecorder.instances = [];
    (globalThis as any).MediaRecorder = FakeMediaRecorder as unknown as typeof MediaRecorder;

    repo = new InMemoryRepo();
    TestBed.configureTestingModule({
      providers: [
        VideoRecorderService,
        RecordingsService,
        { provide: RecordingsRepository, useValue: repo },
      ],
    });
    service = TestBed.inject(VideoRecorderService);
  });

  afterEach(() => {
    service.stopCycle();
    vi.useRealTimers();
    delete (globalThis as any).MediaRecorder;
  });

  it('starts a recording immediately when the cycle starts', () => {
    service.startCycle({} as MediaStream);
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    expect(service.recording()).toBe(true);
  });

  it('stops the in-flight recording after RECORDING_DURATION_MS and starts another after RECORDING_INTERVAL_MS', async () => {
    service.startCycle({} as MediaStream);
    expect(FakeMediaRecorder.instances).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(180_000);
    expect(FakeMediaRecorder.instances[0].state).toBe('inactive');
    expect(service.recording()).toBe(false);

    await vi.advanceTimersByTimeAsync(420_000);
    expect(FakeMediaRecorder.instances).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(FakeMediaRecorder.instances).toHaveLength(2);
  });

  it('finalizes any in-progress recording when the cycle is stopped', async () => {
    service.startCycle({} as MediaStream);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeMediaRecorder.instances[0].state).toBe('recording');

    service.stopCycle();
    expect(FakeMediaRecorder.instances[0].state).toBe('inactive');
    expect(service.active()).toBe(false);
  });

  it('persists each completed recording via the repository', async () => {
    service.startCycle({} as MediaStream);
    await vi.advanceTimersByTimeAsync(180_000);
    await Promise.resolve();
    expect(repo.added).toHaveLength(1);
    expect(repo.added[0].sizeBytes).toBeGreaterThan(0);
  });
});
