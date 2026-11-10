import { ActiveSide } from '../../../shared/domain/active-side';

export interface SessionRecord {
  id: string;
  date: string;
  reps: number;
  durationSeconds: number;
  side: ActiveSide;
  failedReps?: number;
  kettlebellKg?: number;
  kettlebellCount?: 1 | 2;
  minRpm?: number;
  maxRpm?: number;
  meanRpm?: number;
  repsPerMinute?: number[];
}

export const MAX_HISTORY_ENTRIES = 50;
