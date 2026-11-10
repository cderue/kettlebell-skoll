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

export const DEFAULT_EXERCISE_TYPE: ExerciseType = 'half-snatch';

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
] as const;
