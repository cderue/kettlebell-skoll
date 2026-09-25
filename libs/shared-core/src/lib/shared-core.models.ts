export type Lang = 'fr' | 'en';
export type ActiveSide = 'left' | 'right' | 'auto';
export type CameraView = 'front' | 'profile';
export type ExerciseType =
  | 'half-snatch'
  | 'swing'
  | 'kb-clean'
  | 'kb-press'
  | 'pull-up'
  | 'chin-up'
  | 'back-squat'
  | 'front-squat'
  | 'deadlift'
  | 'rdl'
  | 'pushup'
  | 'lunges';

export const ALL_CAMERA_VIEWS: readonly CameraView[] = ['front', 'profile'];
export const DEFAULT_CAMERA_VIEW: CameraView = 'front';
export const ALL_EXERCISE_TYPES: readonly ExerciseType[] = [
  'half-snatch',
  'swing',
  'kb-clean',
  'kb-press',
  'pull-up',
  'chin-up',
  'back-squat',
  'front-squat',
  'deadlift',
  'rdl',
  'pushup',
  'lunges',
];

export type SessionFormat = 'amrap' | 'emom' | 'for-time' | 'tabata';

export interface SessionPreferences {
  sessionFormat: SessionFormat;
  amrapMinutes: number;
  emomMinutes: number;
  emomWorkSeconds: number;
  forTimeTimeCapMinutes: number;
  forTimeTargetReps: number;
  tabataRounds: number;
  tabataWorkSeconds: number;
  tabataRestSeconds: number;
  goal: number;
}

export const DEFAULT_SESSION_PREFERENCES: SessionPreferences = {
  sessionFormat: 'amrap',
  amrapMinutes: 12,
  emomMinutes: 12,
  emomWorkSeconds: 40,
  forTimeTimeCapMinutes: 20,
  forTimeTargetReps: 20,
  tabataRounds: 8,
  tabataWorkSeconds: 20,
  tabataRestSeconds: 10,
  goal: 20,
};

export interface AppSettings {
  elbowFixationSeconds: number;
  elbowAngleMin: number;
  elbowAngleMax: number;
  requireFullBodyVisible: boolean;
  countFailedReps: boolean;
  recordingsEnabled: boolean;
  exerciseType: ExerciseType;
  cameraView: CameraView;
  poseLineThickness: number;
}

export const POSE_LINE_THICKNESS_MIN = 1;
export const POSE_LINE_THICKNESS_MAX = 8;

export const DEFAULT_SETTINGS: AppSettings = {
  elbowFixationSeconds: 1,
  elbowAngleMin: 165,
  elbowAngleMax: 180,
  requireFullBodyVisible: true,
  countFailedReps: true,
  recordingsEnabled: true,
  exerciseType: 'half-snatch',
  cameraView: 'front',
  poseLineThickness: 2,
};

export interface Profile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: 'female' | 'male' | 'other' | '';
  heightCm: number | null;
  weightKg: number | null;
  bodyFatPercent: number | null;
  weeklySessionsTarget: number | null;
  repsPerSessionTarget: number | null;
  weeklyRepsTarget: number | null;
  kettlebellWeightKg: number | null;
  goalTargetDate: string;
  goalDescription: string;
}

export const DEFAULT_PROFILE: Profile = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  birthDate: '',
  gender: '',
  heightCm: null,
  weightKg: null,
  bodyFatPercent: null,
  weeklySessionsTarget: null,
  repsPerSessionTarget: null,
  weeklyRepsTarget: null,
  kettlebellWeightKg: null,
  goalTargetDate: '',
  goalDescription: '',
};

export interface SessionRecord {
  id: string;
  date: string;
  reps: number;
  failedReps: number;
  durationSeconds: number;
  side: ActiveSide;
  kettlebellKg?: number;
  kettlebellCount?: 1 | 2;
  repsPerMinute?: number[];
  minRpm?: number;
  meanRpm?: number;
  maxRpm?: number;
}

export const MAX_HISTORY_ENTRIES = 200;

export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS_OF_WEEK: readonly DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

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
  note?: string;
}

export function jsDayToDayOfWeek(day: number): DayOfWeek {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][day] as DayOfWeek;
}
