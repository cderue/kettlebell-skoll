export const RECORDING_DURATION_MS = 3 * 60 * 1000;
export const RECORDING_INTERVAL_MS = 10 * 60 * 1000;
export const MAX_RECORDINGS = 20;

export interface RecordingMetadata {
  id: string;
  startedAt: number;
  durationMs: number;
  mimeType: string;
  sizeBytes: number;
}

export interface Recording extends RecordingMetadata {
  blob: Blob;
}

/**
 * Returns the input list trimmed to at most `max` entries, keeping the most
 * recently started recordings. Pure function; no side effects.
 */
export function pruneRecordings<T extends { startedAt: number }>(
  list: readonly T[],
  max = MAX_RECORDINGS,
): T[] {
  if (max <= 0) return [];
  if (list.length <= max) return [...list];
  return [...list].sort((a, b) => b.startedAt - a.startedAt).slice(0, max);
}
