import type { SessionFormat } from '../../session/application/live-session.service';

/** Monday = 0 ... Sunday = 6 */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DAYS_OF_WEEK: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

export interface PlannedSession {
  id: string;
  dayOfWeek: DayOfWeek;
  format: SessionFormat;
  amrapMinutes: number;
  emomMinutes: number;
  emomWorkSeconds: number;
  forTimeTimeCapMinutes: number;
  forTimeTargetReps: number;
  tabataRounds: number;
  tabataWorkSeconds: number;
  tabataRestSeconds: number;
  note: string;
}

export const DEFAULT_PLANNED_SESSION: Omit<PlannedSession, 'id' | 'dayOfWeek'> = {
  format: 'amrap',
  amrapMinutes: 12,
  emomMinutes: 10,
  emomWorkSeconds: 40,
  forTimeTimeCapMinutes: 15,
  forTimeTargetReps: 100,
  tabataRounds: 8,
  tabataWorkSeconds: 20,
  tabataRestSeconds: 10,
  note: '',
};

/** Converts a JS `Date.getDay()` value (0 = Sunday) to our Monday-first `DayOfWeek`. */
export function jsDayToDayOfWeek(jsDay: number): DayOfWeek {
  return ((jsDay + 6) % 7) as DayOfWeek;
}
