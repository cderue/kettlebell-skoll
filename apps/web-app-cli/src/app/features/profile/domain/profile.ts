export type Gender = 'unspecified' | 'female' | 'male' | 'other';

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: Gender;
  heightCm: number | null;
  weightKg: number | null;
  bodyFatPct: number | null;
  weeklySessionsTarget: number | null;
  repsPerSessionTarget: number | null;
  weeklyRepsTarget: number | null;
  kettlebellWeightKg: number | null;
  goalTargetDate: string;
  goalDescription: string;
}

export const DEFAULT_PROFILE: UserProfile = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  birthDate: '',
  gender: 'unspecified',
  heightCm: null,
  weightKg: null,
  bodyFatPct: null,
  weeklySessionsTarget: null,
  repsPerSessionTarget: null,
  weeklyRepsTarget: null,
  kettlebellWeightKg: null,
  goalTargetDate: '',
  goalDescription: '',
};

export function computeAge(birthDate: string, now: Date = new Date()): number | null {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  if (isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

export function computeBmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  if (m <= 0) return null;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}
