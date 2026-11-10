import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ALL_CAMERA_VIEWS, CameraView } from '../../../shared/domain/camera-view';
import { ExerciseType, ALL_EXERCISE_TYPES } from '../../../shared/domain/exercise-type';
import { POSE_LINE_THICKNESS_MAX, POSE_LINE_THICKNESS_MIN } from '../domain/app-settings';
import { SettingsRepository } from '../infrastructure/settings.repository';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly repo = inject(SettingsRepository);
  private readonly initial = this.repo.load();
  readonly elbowFixationSeconds = signal<number>(this.initial.elbowFixationSeconds);
  readonly elbowAngleMin = signal<number>(this.initial.elbowAngleMin);
  readonly elbowAngleMax = signal<number>(this.initial.elbowAngleMax);
  readonly requireFullBodyVisible = signal<boolean>(this.initial.requireFullBodyVisible);
  readonly countFailedReps = signal<boolean>(this.initial.countFailedReps);
  readonly recordingsEnabled = signal<boolean>(this.initial.recordingsEnabled);
  readonly exerciseType = signal<ExerciseType>(this.initial.exerciseType);
  readonly cameraView = signal<CameraView>(this.initial.cameraView);
  readonly poseLineThickness = signal<number>(this.initial.poseLineThickness);
  readonly elbowHoldMs = computed(() => Math.round(this.elbowFixationSeconds() * 1000));

  constructor() {
    effect(() => {
      this.repo.save({
        elbowFixationSeconds: this.elbowFixationSeconds(),
        elbowAngleMin: this.elbowAngleMin(),
        elbowAngleMax: this.elbowAngleMax(),
        requireFullBodyVisible: this.requireFullBodyVisible(),
        countFailedReps: this.countFailedReps(),
        recordingsEnabled: this.recordingsEnabled(),
        exerciseType: this.exerciseType(),
        cameraView: this.cameraView(),
        poseLineThickness: this.poseLineThickness(),
      });
    });
  }

  setExerciseType(value: ExerciseType | string): void {
    if (!(ALL_EXERCISE_TYPES as readonly string[]).includes(value)) return;
    this.exerciseType.set(value as ExerciseType);
  }

  setCameraView(value: CameraView | string): void {
    if (!(ALL_CAMERA_VIEWS as readonly string[]).includes(value)) return;
    this.cameraView.set(value as CameraView);
  }

  setRequireFullBodyVisible(value: boolean): void {
    this.requireFullBodyVisible.set(!!value);
  }

  toggleRequireFullBodyVisible(): void {
    this.requireFullBodyVisible.update(v => !v);
  }

  setCountFailedReps(value: boolean): void {
    this.countFailedReps.set(!!value);
  }

  toggleCountFailedReps(): void {
    this.countFailedReps.update(v => !v);
  }

  setRecordingsEnabled(value: boolean): void {
    this.recordingsEnabled.set(!!value);
  }

  toggleRecordingsEnabled(): void {
    this.recordingsEnabled.update(v => !v);
  }

  setElbowFixationSeconds(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v) || v < 0) return;
    const clamped = Math.min(10, Math.max(0, Math.round(v * 10) / 10));
    this.elbowFixationSeconds.set(clamped);
  }

  setElbowAngleMin(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v)) return;
    const clamped = Math.min(180, Math.max(0, Math.round(v)));
    const max = this.elbowAngleMax();
    this.elbowAngleMin.set(Math.min(clamped, max));
  }

  setElbowAngleMax(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v)) return;
    const clamped = Math.min(180, Math.max(0, Math.round(v)));
    const min = this.elbowAngleMin();
    this.elbowAngleMax.set(Math.max(clamped, min));
  }

  setPoseLineThickness(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v)) return;
    const rounded = Math.round(v * 2) / 2;
    const clamped = Math.min(POSE_LINE_THICKNESS_MAX, Math.max(POSE_LINE_THICKNESS_MIN, rounded));
    this.poseLineThickness.set(clamped);
  }
}
