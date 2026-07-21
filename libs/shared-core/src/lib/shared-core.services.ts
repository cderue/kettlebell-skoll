import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ALL_CAMERA_VIEWS, ALL_EXERCISE_TYPES, AppSettings, DEFAULT_SETTINGS, PlannedSession, Profile, SessionPreferences, SessionRecord, MAX_HISTORY_ENTRIES, POSE_LINE_THICKNESS_MAX, POSE_LINE_THICKNESS_MIN } from './shared-core.models';
import { HistoryRepositoryPort, PlanRepositoryPort, ProfileRepositoryPort, SessionPreferencesRepositoryPort, SettingsRepositoryPort } from './shared-core.ports';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly repo = inject(SettingsRepositoryPort);
  private readonly initial = this.repo.load();
  readonly elbowFixationSeconds = signal<number>(this.initial.elbowFixationSeconds);
  readonly elbowAngleMin = signal<number>(this.initial.elbowAngleMin);
  readonly elbowAngleMax = signal<number>(this.initial.elbowAngleMax);
  readonly requireFullBodyVisible = signal<boolean>(this.initial.requireFullBodyVisible);
  readonly countFailedReps = signal<boolean>(this.initial.countFailedReps);
  readonly recordingsEnabled = signal<boolean>(this.initial.recordingsEnabled);
  readonly exerciseType = signal(this.initial.exerciseType);
  readonly cameraView = signal(this.initial.cameraView);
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

  setExerciseType(value: string): void {
    if (!(ALL_EXERCISE_TYPES as readonly string[]).includes(value)) return;
    this.exerciseType.set(value as AppSettings['exerciseType']);
  }

  setCameraView(value: string): void {
    if (!(ALL_CAMERA_VIEWS as readonly string[]).includes(value)) return;
    this.cameraView.set(value as AppSettings['cameraView']);
  }

  setRequireFullBodyVisible(value: boolean): void { this.requireFullBodyVisible.set(!!value); }
  toggleRequireFullBodyVisible(): void { this.requireFullBodyVisible.update(v => !v); }
  setCountFailedReps(value: boolean): void { this.countFailedReps.set(!!value); }
  toggleCountFailedReps(): void { this.countFailedReps.update(v => !v); }
  setRecordingsEnabled(value: boolean): void { this.recordingsEnabled.set(!!value); }
  toggleRecordingsEnabled(): void { this.recordingsEnabled.update(v => !v); }

  setElbowFixationSeconds(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v) || v < 0) return;
    this.elbowFixationSeconds.set(Math.min(10, Math.max(0, Math.round(v * 10) / 10)));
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

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly repo = inject(HistoryRepositoryPort);
  readonly history = signal<SessionRecord[]>(this.repo.load());
  readonly recent = computed(() => this.history().slice(0, 5));
  readonly totalReps = computed(() => this.history().reduce((sum, s) => sum + s.reps, 0));
  readonly totalDurationSeconds = computed(() => this.history().reduce((sum, s) => sum + s.durationSeconds, 0));
  readonly averageRate = computed(() => {
    const total = this.totalDurationSeconds();
    if (total <= 0) return 0;
    return Math.round((this.totalReps() / total) * 600) / 10;
  });

  add(record: SessionRecord): void {
    const updated = [record, ...this.history()].slice(0, MAX_HISTORY_ENTRIES);
    this.history.set(updated);
    this.repo.save(updated);
  }

  update(id: string, edits: { reps: number; failedReps: number; kettlebellKg?: number; kettlebellCount?: 1 | 2; }): void {
    const list = this.history();
    const idx = list.findIndex(s => s.id === id);
    if (idx < 0) return;
    const original = list[idx];
    const next: SessionRecord = {
      ...original,
      reps: Math.max(0, Math.floor(edits.reps)),
      failedReps: Math.max(0, Math.floor(edits.failedReps)),
      kettlebellKg: edits.kettlebellKg !== undefined ? edits.kettlebellKg : original.kettlebellKg,
      kettlebellCount: edits.kettlebellCount !== undefined ? edits.kettlebellCount : original.kettlebellCount,
    };
    const copy = list.slice();
    copy[idx] = next;
    this.history.set(copy);
    this.repo.save(copy);
  }

  delete(id: string): void {
    const next = this.history().filter(s => s.id !== id);
    this.history.set(next);
    this.repo.save(next);
  }

  clear(): void {
    this.history.set([]);
    this.repo.clear();
  }

  setAll(records: SessionRecord[]): void {
    const capped = records.slice(0, MAX_HISTORY_ENTRIES);
    this.history.set(capped);
    this.repo.save(capped);
  }

  sessionRate(s: SessionRecord): number {
    if (s.durationSeconds <= 0) return 0;
    return Math.round((s.reps / s.durationSeconds) * 600) / 10;
  }
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly repo = inject(ProfileRepositoryPort);
  private readonly initial = this.repo.load();
  readonly profile = signal<Profile>(this.initial);

  constructor() {
    effect(() => this.repo.save(this.profile()));
  }

  patch(partial: Partial<Profile>): void {
    this.profile.update(current => ({ ...current, ...partial }));
  }

  setNumber<K extends keyof Profile>(key: K, value: string | number | null): void {
    const n = typeof value === 'number' ? value : (value === '' ? null : Number(value));
    if (value === '' || value === null) {
      this.profile.update(current => ({ ...current, [key]: null } as Profile));
      return;
    }
    if (!Number.isFinite(n)) return;
    this.profile.update(current => ({ ...current, [key]: n } as Profile));
  }
}

@Injectable({ providedIn: 'root' })
export class SessionPreferencesService {
  private readonly repo = inject(SessionPreferencesRepositoryPort);
  private readonly initial = this.repo.load();
  readonly sessionFormat = signal(this.initial.sessionFormat);
  readonly amrapMinutes = signal(this.initial.amrapMinutes);
  readonly emomMinutes = signal(this.initial.emomMinutes);
  readonly emomWorkSeconds = signal(this.initial.emomWorkSeconds);
  readonly forTimeTimeCapMinutes = signal(this.initial.forTimeTimeCapMinutes);
  readonly forTimeTargetReps = signal(this.initial.forTimeTargetReps);
  readonly tabataRounds = signal(this.initial.tabataRounds);
  readonly tabataWorkSeconds = signal(this.initial.tabataWorkSeconds);
  readonly tabataRestSeconds = signal(this.initial.tabataRestSeconds);
  readonly goal = signal(this.initial.goal);

  constructor() {
    effect(() => {
      this.repo.save({
        sessionFormat: this.sessionFormat(),
        amrapMinutes: this.amrapMinutes(),
        emomMinutes: this.emomMinutes(),
        emomWorkSeconds: this.emomWorkSeconds(),
        forTimeTimeCapMinutes: this.forTimeTimeCapMinutes(),
        forTimeTargetReps: this.forTimeTargetReps(),
        tabataRounds: this.tabataRounds(),
        tabataWorkSeconds: this.tabataWorkSeconds(),
        tabataRestSeconds: this.tabataRestSeconds(),
        goal: this.goal(),
      });
    });
  }

  setSessionFormat(format: SessionPreferences['sessionFormat']): void { this.sessionFormat.set(format); }
  setAmrapMinutes(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.amrapMinutes.set(Math.min(180, Math.max(1, Math.round(n)))); }
  setEmomMinutes(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.emomMinutes.set(Math.min(180, Math.max(1, Math.round(n)))); }
  setEmomWorkSeconds(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.emomWorkSeconds.set(Math.min(59, Math.max(1, Math.round(n)))); }
  setForTimeTimeCapMinutes(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.forTimeTimeCapMinutes.set(Math.min(180, Math.max(1, Math.round(n)))); }
  setForTimeTargetReps(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.forTimeTargetReps.set(Math.min(1000, Math.max(1, Math.round(n)))); }
  setTabataRounds(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.tabataRounds.set(Math.min(60, Math.max(1, Math.round(n)))); }
  setTabataWorkSeconds(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.tabataWorkSeconds.set(Math.min(60, Math.max(1, Math.round(n)))); }
  setTabataRestSeconds(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n < 0) return; this.tabataRestSeconds.set(Math.min(60, Math.max(0, Math.round(n)))); }
  setGoal(value: string | number): void { const n = typeof value === 'number' ? value : parseFloat(value); if (!isFinite(n) || n <= 0) return; this.goal.set(Math.floor(n)); }
}

@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly repo = inject(PlanRepositoryPort);
  readonly sessions = signal<PlannedSession[]>(this.repo.load());

  upsert(session: PlannedSession): void {
    const list = this.sessions();
    const idx = list.findIndex(s => s.id === session.id);
    const updated = idx >= 0 ? list.map(s => (s.id === session.id ? session : s)) : [...list, session];
    this.sessions.set(updated);
    this.repo.save(updated);
  }

  remove(id: string): void {
    const updated = this.sessions().filter(s => s.id !== id);
    this.sessions.set(updated);
    this.repo.save(updated);
  }
}
