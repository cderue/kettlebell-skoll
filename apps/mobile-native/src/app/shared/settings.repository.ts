import { Injectable } from '@angular/core';
import { AppSettings, DEFAULT_SETTINGS, ALL_CAMERA_VIEWS, ALL_EXERCISE_TYPES, CameraView, ExerciseType, POSE_LINE_THICKNESS_MAX, POSE_LINE_THICKNESS_MIN } from '@demo-workspace-cliwrap/shared-core';
import { SettingsRepositoryPort } from '@demo-workspace-cliwrap/shared-core';
import { mobileJsonStorage } from './mobile-storage';

const SETTINGS_STORAGE_KEY = 'half-snatch-settings';

@Injectable({ providedIn: 'root' })
export class MobileSettingsRepository implements SettingsRepositoryPort {
  load(): AppSettings {
    const out: AppSettings = { ...DEFAULT_SETTINGS };
    try {
      const raw = mobileJsonStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        const v = parsed?.elbowFixationSeconds;
        if (typeof v === 'number' && isFinite(v) && v >= 0) out.elbowFixationSeconds = v;
        const lo = parsed?.elbowAngleMin;
        const hi = parsed?.elbowAngleMax;
        if (typeof lo === 'number' && isFinite(lo) && lo >= 0 && lo <= 180) out.elbowAngleMin = lo;
        if (typeof hi === 'number' && isFinite(hi) && hi >= 0 && hi <= 180) out.elbowAngleMax = hi;
        if (out.elbowAngleMin > out.elbowAngleMax) [out.elbowAngleMin, out.elbowAngleMax] = [out.elbowAngleMax, out.elbowAngleMin];
        if (typeof parsed?.requireFullBodyVisible === 'boolean') out.requireFullBodyVisible = parsed.requireFullBodyVisible;
        if (typeof parsed?.countFailedReps === 'boolean') out.countFailedReps = parsed.countFailedReps;
        if (typeof parsed?.recordingsEnabled === 'boolean') out.recordingsEnabled = parsed.recordingsEnabled;
        const ex = parsed?.exerciseType;
        if (typeof ex === 'string' && (ALL_EXERCISE_TYPES as readonly string[]).includes(ex)) out.exerciseType = ex as ExerciseType;
        const cv = parsed?.cameraView;
        if (typeof cv === 'string' && (ALL_CAMERA_VIEWS as readonly string[]).includes(cv)) out.cameraView = cv as CameraView;
        const pt = parsed?.poseLineThickness;
        if (typeof pt === 'number' && isFinite(pt) && pt >= POSE_LINE_THICKNESS_MIN && pt <= POSE_LINE_THICKNESS_MAX) out.poseLineThickness = pt;
      }
    } catch {}
    return out;
  }

  save(settings: AppSettings): void {
    try { mobileJsonStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }
}
