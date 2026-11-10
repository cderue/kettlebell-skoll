import { describe, expect, it } from 'vitest';
import { MAX_RECORDINGS, RECORDING_DURATION_MS, RECORDING_INTERVAL_MS, pruneRecordings } from './recording';

describe('recording domain', () => {
  it('exposes 3-minute duration and 10-minute cycle', () => {
    expect(RECORDING_DURATION_MS).toBe(180_000);
    expect(RECORDING_INTERVAL_MS).toBe(600_000);
    expect(RECORDING_INTERVAL_MS).toBeGreaterThan(RECORDING_DURATION_MS);
  });

  it('keeps list intact when below cap', () => {
    const list = [{ startedAt: 1 }, { startedAt: 2 }];
    expect(pruneRecordings(list, 5)).toEqual(list);
  });

  it('drops the oldest recordings when above cap', () => {
    const list = [
      { startedAt: 100 },
      { startedAt: 300 },
      { startedAt: 200 },
      { startedAt: 50 },
    ];
    const pruned = pruneRecordings(list, 2);
    expect(pruned.map(r => r.startedAt)).toEqual([300, 200]);
  });

  it('returns empty when max is zero or negative', () => {
    expect(pruneRecordings([{ startedAt: 1 }], 0)).toEqual([]);
    expect(pruneRecordings([{ startedAt: 1 }], -1)).toEqual([]);
  });

  it('defaults to MAX_RECORDINGS', () => {
    const list = Array.from({ length: MAX_RECORDINGS + 5 }, (_, i) => ({ startedAt: i }));
    expect(pruneRecordings(list)).toHaveLength(MAX_RECORDINGS);
  });
});
