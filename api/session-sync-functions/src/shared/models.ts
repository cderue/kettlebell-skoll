export interface SessionRecord {
  id: string;
  date: string;
  reps: number;
  failedReps: number;
  durationSeconds: number;
  side: 'left' | 'right' | 'auto';
  kettlebellKg?: number;
  kettlebellCount?: 1 | 2;
  repsPerMinute?: number[];
  minRpm?: number;
  meanRpm?: number;
  maxRpm?: number;
  [key: string]: unknown;
}

export interface SyncRequestBody {
  sessions: SessionRecord[];
}

export interface SyncResponseBody {
  pushed: number;
  total: number;
  sessions: SessionRecord[];
}
