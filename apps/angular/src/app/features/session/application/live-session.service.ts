import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ActiveSide } from '../../../shared/domain/active-side';
import { CameraView } from '../../../shared/domain/camera-view';
import { ExerciseType } from '../../../shared/domain/exercise-type';
import { HistoryService } from '../../history/application/history.service';
import { SessionRecord } from '../../history/domain/session-record';
import { ProfileService } from '../../profile/application/profile.service';
import { SettingsService } from '../../settings/application/settings.service';
import { DEFAULT_SESSION_PREFERENCES, SessionPreferencesRepository } from '../infrastructure/session-preferences.repository';
import { RepCounter } from '../domain/rep-counter';
import { RepPhase } from '../domain/rep-phase';
import { AudioCueService } from '../infrastructure/audio-cue.service';

export type AppStatus = 'idle' | 'loading' | 'running' | 'error';
export type DurationMode = 'elapsed' | 'timer';
export type SessionFormat = 'amrap' | 'emom' | 'for-time' | 'tabata';

const COUNTDOWN_SECONDS = 10;
const DEFAULT_KETTLEBELL_KG = 24;
const MIN_KETTLEBELL_KG = 2;
const MAX_KETTLEBELL_KG = 48;
const KETTLEBELL_STEP_KG = 2;
const LIFT_HEIGHT_M = 1.8;
const G = 9.81;

/**
 * Application-layer service that owns runtime session state.
 * Coordinates the domain RepCounter with infrastructure (camera/pose) and history.
 * Held in a `providedIn: 'root'` scope so state survives navigating between pages.
 */
@Injectable({ providedIn: 'root' })
export class LiveSessionService {
  private readonly repCounter = inject(RepCounter);
  private readonly history = inject(HistoryService);
  private readonly settings = inject(SettingsService);
  private readonly profile = inject(ProfileService);
  private readonly prefsRepo = inject(SessionPreferencesRepository);
  private readonly audioCue = inject(AudioCueService);

  private readonly initialPreferences = { ...DEFAULT_SESSION_PREFERENCES, ...this.prefsRepo.load() };

  readonly status = signal<AppStatus>('idle');
  readonly repCount = signal(0);
  readonly failedRepCount = signal(0);
  readonly phase = signal<RepPhase>('waiting');
  readonly activeSide = signal<ActiveSide>('auto');
  readonly detectedSide = signal<'left' | 'right' | null>(null);
  readonly errorMessage = signal('');
  readonly exerciseType = this.settings.exerciseType;
  readonly cameraView = this.settings.cameraView;
  readonly sessionFormat = signal<SessionFormat>(this.initialPreferences.sessionFormat);
  readonly amrapMinutes = signal(this.initialPreferences.amrapMinutes);
  readonly emomMinutes = signal(this.initialPreferences.emomMinutes);
  readonly emomWorkSeconds = signal(this.initialPreferences.emomWorkSeconds);
  readonly forTimeTimeCapMinutes = signal(this.initialPreferences.forTimeTimeCapMinutes);
  readonly forTimeTargetReps = signal(this.initialPreferences.forTimeTargetReps);
  readonly tabataRounds = signal(this.initialPreferences.tabataRounds);
  readonly tabataWorkSeconds = signal(this.initialPreferences.tabataWorkSeconds);
  readonly tabataRestSeconds = signal(this.initialPreferences.tabataRestSeconds);

  readonly countdown = signal(0);
  readonly elapsedSeconds = signal(0);
  readonly timerRunning = signal(false);
  readonly durationMode = signal<DurationMode>('elapsed');
  readonly timerTotalSeconds = signal(180);
  readonly paused = signal(false);
  readonly stopRequestVersion = signal(0);
  readonly goal = signal(this.initialPreferences.goal);

  readonly repTimestamps = signal<number[]>([]);
  readonly frequencySeries = signal<number[]>(new Array(30).fill(0));
  readonly maxPowerW = signal(0);
  readonly repFlash = signal(false);
  readonly repsPerMinute = signal<number[]>([]);
  readonly currentMinuteReps = signal(0);
  readonly bodyVisible = signal(false);
  readonly awaitingBody = signal(false);

  readonly kettlebellKg = signal<number>(
    this.profile.profile().kettlebellWeightKg ?? DEFAULT_KETTLEBELL_KG
  );
  readonly kettlebellMinKg = MIN_KETTLEBELL_KG;
  readonly kettlebellMaxKg = MAX_KETTLEBELL_KG;
  readonly kettlebellStepKg = KETTLEBELL_STEP_KG;
  readonly kettlebellCount = signal<1 | 2>(1);

  readonly TIMER_PRESETS_SECONDS = [60, 180, 300, 600, 900, 1800];

  private countdownIntervalId: ReturnType<typeof setInterval> | null = null;
  private elapsedIntervalId: ReturnType<typeof setInterval> | null = null;
  private metricsIntervalId: ReturnType<typeof setInterval> | null = null;
  private exerciseStartMs: number | null = null;
  private pausedAccumMs = 0;
  private pauseStartMs: number | null = null;
  private repFlashTimeout: ReturnType<typeof setTimeout> | null = null;
  private prevRepCount = 0;
  private prevFailedCount = 0;
  private sessionRepTimestamps: number[] = [];
  private onTimerExpired: (() => void) | null = null;
  private stopHandler: (() => void) | null = null;
  private startHandler: (() => void) | null = null;
  private elbowFixedCuePlayed = false;
  private elbowFixedAtMs: number | null = null;
  private elbowEndCuePlayed = false;
  private validRepCountedThisAttempt = false;

  readonly elapsedLabel = computed(() => this.formatTime(this.elapsedSeconds()));

  readonly remainingSeconds = computed(() =>
    Math.max(0, this.timerTotalSeconds() - this.elapsedSeconds())
  );

  readonly durationDisplayLabel = computed(() =>
    this.durationMode() === 'timer'
      ? this.formatTime(this.remainingSeconds())
      : this.elapsedLabel()
  );

  readonly frequency = computed(() => {
    const now = Date.now();
    const recent = this.repTimestamps().filter(t => now - t <= 60_000);
    return recent.length;
  });

  readonly goalProgress = computed(() => {
    const g = this.goal();
    if (g <= 0) return 0;
    return Math.min(100, Math.round((this.repCount() / g) * 100));
  });

  readonly isMoving = computed(() =>
    this.status() === 'running' &&
    !this.paused() &&
    this.countdown() === 0 &&
    this.phase() !== 'waiting'
  );

  readonly durationPercent = computed(() => {
    if (this.durationMode() === 'timer') {
      const total = this.timerTotalSeconds();
      if (total <= 0) return 0;
      return Math.min(100, (this.elapsedSeconds() / total) * 100);
    }
    return Math.min(100, this.elapsedSeconds() / 144);
  });

  readonly customTimerMinutes = computed(() => Math.max(1, Math.round(this.timerTotalSeconds() / 60)));

  readonly isLastMinute = computed(() => {
    if (this.durationMode() !== 'timer') return false;
    if (!this.timerRunning()) return false;
    if (this.paused()) return false;
    if (this.timerTotalSeconds() <= 60) return false;
    const remaining = this.remainingSeconds();
    return remaining > 0 && remaining <= 60;
  });

  readonly todaySequence = computed(() => {
    const today = new Date().toDateString();
    const todayCount = this.history.history().filter(s =>
      new Date(s.date).toDateString() === today
    ).length;
    return todayCount + 1;
  });

  readonly dayNumber = computed(() => {
    const days = new Set(this.history.history().map(s => new Date(s.date).toDateString()));
    days.add(new Date().toDateString());
    return days.size;
  });

  readonly sessionFormatLabel = computed(() => {
    switch (this.sessionFormat()) {
      case 'emom': return 'EMOM';
      case 'for-time': return 'FOR TIME';
      case 'tabata': return 'TABATA';
      case 'amrap':
      default:
        return 'AMRAP';
    }
  });

  readonly sessionFormatDurationSeconds = computed(() => {
    switch (this.sessionFormat()) {
      case 'emom':
        return Math.max(60, this.emomMinutes() * 60);
      case 'for-time':
        return Math.max(60, this.forTimeTimeCapMinutes() * 60);
      case 'tabata': {
        const cycleSeconds = Math.max(1, this.tabataWorkSeconds() + this.tabataRestSeconds());
        return Math.max(cycleSeconds, this.tabataRounds() * cycleSeconds);
      }
      case 'amrap':
      default:
        return Math.max(60, this.amrapMinutes() * 60);
    }
  });

  readonly sessionFormatSummary = computed(() => {
    switch (this.sessionFormat()) {
      case 'emom':
        return `${this.emomMinutes()} min · ${this.emomWorkSeconds()}s work / min`;
      case 'for-time':
        return `${this.forTimeTargetReps()} reps · cap ${this.forTimeTimeCapMinutes()} min`;
      case 'tabata':
        return `${this.tabataRounds()} rounds · ${this.tabataWorkSeconds()}s/${this.tabataRestSeconds()}s`;
      case 'amrap':
      default:
        return `${this.amrapMinutes()} min AMRAP`;
    }
  });

  constructor() {
    // Push elbow hold time from settings into the domain service.
    effect(() => {
      this.repCounter.setElbowHoldMs(this.settings.elbowHoldMs());
    });
    // Push the minimum elbow angle that counts as "arm extended".
    effect(() => {
      this.repCounter.setElbowAngleMin(this.settings.elbowAngleMin());
    });
    // Push exercise type from settings into the domain service.
    effect(() => {
      this.repCounter.setExerciseType(this.settings.exerciseType());
      // Mirror state out so any UI bound to the runtime signals resets too.
      this.repCount.set(0);
      this.failedRepCount.set(0);
      this.prevRepCount = 0;
      this.prevFailedCount = 0;
      this.phase.set('waiting');
    }, { allowSignalWrites: true });
    // Push camera view (front/profile) from settings into the domain service.
    effect(() => {
      this.repCounter.setCameraView(this.settings.cameraView());
      this.repCount.set(0);
      this.failedRepCount.set(0);
      this.prevRepCount = 0;
      this.prevFailedCount = 0;
      this.phase.set('waiting');
    }, { allowSignalWrites: true });

    effect(() => {
      this.prefsRepo.save({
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

  selectExercise(type: ExerciseType): void {
    this.settings.setExerciseType(type);
  }

  selectCameraView(view: CameraView): void {
    this.settings.setCameraView(view);
  }

  selectSessionFormat(format: SessionFormat): void {
    this.sessionFormat.set(format);
    this.syncDurationFromSessionFormat();
  }

  setAmrapMinutes(value: string | number): void {
    const minutes = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(minutes) || minutes <= 0) return;
    this.amrapMinutes.set(Math.min(180, Math.max(1, Math.round(minutes))));
    if (this.sessionFormat() === 'amrap') this.syncDurationFromSessionFormat();
  }

  setEmomMinutes(value: string | number): void {
    const minutes = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(minutes) || minutes <= 0) return;
    this.emomMinutes.set(Math.min(180, Math.max(1, Math.round(minutes))));
    if (this.sessionFormat() === 'emom') this.syncDurationFromSessionFormat();
  }

  setEmomWorkSeconds(value: string | number): void {
    const seconds = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(seconds) || seconds <= 0) return;
    const clamped = Math.min(59, Math.max(1, Math.round(seconds)));
    this.emomWorkSeconds.set(clamped);
  }

  setForTimeTimeCapMinutes(value: string | number): void {
    const minutes = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(minutes) || minutes <= 0) return;
    this.forTimeTimeCapMinutes.set(Math.min(180, Math.max(1, Math.round(minutes))));
    if (this.sessionFormat() === 'for-time') this.syncDurationFromSessionFormat();
  }

  setForTimeTargetReps(value: string | number): void {
    const reps = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(reps) || reps <= 0) return;
    this.forTimeTargetReps.set(Math.min(1000, Math.max(1, Math.round(reps))));
  }

  setTabataRounds(value: string | number): void {
    const rounds = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(rounds) || rounds <= 0) return;
    this.tabataRounds.set(Math.min(60, Math.max(1, Math.round(rounds))));
    if (this.sessionFormat() === 'tabata') this.syncDurationFromSessionFormat();
  }

  setTabataWorkSeconds(value: string | number): void {
    const seconds = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(seconds) || seconds <= 0) return;
    this.tabataWorkSeconds.set(Math.min(60, Math.max(1, Math.round(seconds))));
    if (this.sessionFormat() === 'tabata') this.syncDurationFromSessionFormat();
  }

  setTabataRestSeconds(value: string | number): void {
    const seconds = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(seconds) || seconds < 0) return;
    this.tabataRestSeconds.set(Math.min(60, Math.max(0, Math.round(seconds))));
    if (this.sessionFormat() === 'tabata') this.syncDurationFromSessionFormat();
  }

  // === Use cases ===

  selectSide(side: ActiveSide): void {
    this.activeSide.set(side);
    this.repCounter.setSide(side);
    this.repCount.set(0);
    this.failedRepCount.set(0);
    this.phase.set('waiting');
  }

  setKettlebellKg(value: string | number): void {
    const v = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(v)) return;
    const clamped = Math.min(MAX_KETTLEBELL_KG, Math.max(MIN_KETTLEBELL_KG, Math.round(v)));
    this.kettlebellKg.set(clamped);
  }

  adjustKettlebellKg(deltaKg: number): void {
    this.setKettlebellKg(this.kettlebellKg() + deltaKg);
  }

  setKettlebellCount(count: 1 | 2): void {
    if (count !== 1 && count !== 2) return;
    this.kettlebellCount.set(count);
  }

  setDurationMode(mode: DurationMode): void {
    this.durationMode.set(mode);
  }

  setTimerTotal(seconds: number): void {
    if (seconds > 0) this.timerTotalSeconds.set(seconds);
  }

  setTimerFromMinutes(value: string | number): void {
    const minutes = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(minutes) || minutes <= 0) return;
    const clamped = Math.min(180, Math.max(1, Math.round(minutes)));
    this.timerTotalSeconds.set(clamped * 60);
  }

  setGoal(value: number): void {
    if (Number.isFinite(value) && value > 0) this.goal.set(Math.floor(value));
  }

  /**
   * Begins a session: resets domain + state, starts countdown timer.
   * Caller (SessionPageComponent) is responsible for camera/pose lifecycle.
   * Pass `onTimerExpired` to be notified when the timer mode reaches the configured total.
   */
  beginSession(frameHeight: number, onTimerExpired: () => void): void {
    this.syncDurationFromSessionFormat();
    this.repCounter.setSide(this.activeSide());
    this.repCounter.reset();
    this.repCounter.setFrameHeight(frameHeight || 640);
    this.prevRepCount = 0;
    this.prevFailedCount = 0;
    this.failedRepCount.set(0);
    this.repCount.set(0);
    this.phase.set('waiting');
    this.repTimestamps.set([]);
    this.sessionRepTimestamps = [];
    this.repsPerMinute.set([]);
    this.currentMinuteReps.set(0);
    this.elbowFixedCuePlayed = false;
    this.elbowEndCuePlayed = false;
    this.elbowFixedAtMs = null;
    this.validRepCountedThisAttempt = false;
    this.frequencySeries.set(new Array(30).fill(0));
    this.maxPowerW.set(0);
    this.errorMessage.set('');
    this.status.set('running');
    this.onTimerExpired = onTimerExpired;
    if (this.settings.requireFullBodyVisible() && !this.bodyVisible()) {
      this.awaitingBody.set(true);
      this.countdown.set(0);
      this.elapsedSeconds.set(0);
      this.timerRunning.set(false);
    } else {
      this.awaitingBody.set(false);
      this.startTimer();
    }
  }

  /** Reports whether the full athlete body is visible in the current camera frame. */
  setBodyVisible(visible: boolean): void {
    const wasVisible = this.bodyVisible();
    this.bodyVisible.set(visible);
    if (visible && !wasVisible && this.awaitingBody() && this.status() === 'running') {
      this.awaitingBody.set(false);
      this.startTimer();
    }
  }

  setFrameHeight(h: number): void {
    this.repCounter.setFrameHeight(h);
  }

  /** Apply a domain result coming from the rAF loop. Returns whether a new rep occurred. */
  applyDetectionResult(result: { count: number; failed: number; phase: RepPhase }): void {
    this.phase.set(result.phase);
    this.detectedSide.set(this.repCounter.getDetectedSide());
    // Reps only count once the exercise timer is actually running (after countdown
    // and any wait-for-full-body gating). Anything detected before that is absorbed
    // into the baseline so the display stays at zero.
    if (!this.timerRunning()) {
      this.prevRepCount = result.count;
      this.prevFailedCount = result.failed;
      return;
    }
    // Reconcile with the domain only to detect the END of an attempt (descent past chin).
    // Validity itself is decided in checkElbowFixedCue at the moment of the first lockout beep.
    const validDelta = result.count - this.prevRepCount;
    const failedDelta = result.failed - this.prevFailedCount;
    this.prevRepCount = result.count;
    this.prevFailedCount = result.failed;
    const completedAttempts = validDelta + failedDelta;
    if (completedAttempts > 0) {
      if (!this.validRepCountedThisAttempt && this.settings.countFailedReps()) {
        // No first-beep fired during this attempt → fails our criterion.
        this.failedRepCount.update(n => n + completedAttempts);
      }
      // Whether validated or not, the attempt is over — clear the latch for the next rep.
      this.validRepCountedThisAttempt = false;
    }
    this.checkElbowFixedCue(result.phase);
  }

  private checkElbowFixedCue(phase: RepPhase): void {
    // Reset the latch once the lifter is no longer in the lockout-eligible part of the rep.
    if (phase !== 'overhead' && phase !== 'drive' && phase !== 'descent') {
      this.resetElbowCueState();
      return;
    }
    if (!this.elbowFixedCuePlayed) {
      const angle = this.repCounter.getElbowAngleDeg();
      if (angle === null) return;
      if (angle >= this.settings.elbowAngleMin()) {
        this.elbowFixedCuePlayed = true;
        this.elbowFixedAtMs = Date.now();
        this.audioCue.playLockoutCue();
        // A rep is valid the instant the first lockout beep fires (one per attempt).
        if (this.timerRunning() && !this.validRepCountedThisAttempt) {
          this.validRepCountedThisAttempt = true;
          this.repCount.update(n => n + 1);
          this.handleNewRep(1);
        }
      }
      return;
    }
    if (this.elbowEndCuePlayed || this.elbowFixedAtMs === null) return;
    if (Date.now() - this.elbowFixedAtMs >= this.settings.elbowHoldMs()) {
      this.elbowEndCuePlayed = true;
      this.audioCue.playLockoutEndCue();
    }
  }

  private resetElbowCueState(): void {
    this.elbowFixedCuePlayed = false;
    this.elbowEndCuePlayed = false;
    this.elbowFixedAtMs = null;
  }

  endSession(): void {
    this.saveSessionToHistory();
    this.stopTimer();
    this.status.set('idle');
    this.awaitingBody.set(false);
  }

  resetSession(): void {
    this.repCounter.reset();
    this.repCount.set(0);
    this.failedRepCount.set(0);
    this.prevRepCount = 0;
    this.prevFailedCount = 0;
    this.phase.set('waiting');
    this.detectedSide.set(null);
    this.repTimestamps.set([]);
    this.sessionRepTimestamps = [];
    this.repsPerMinute.set([]);
    this.currentMinuteReps.set(0);
    this.elbowFixedCuePlayed = false;
    this.elbowEndCuePlayed = false;
    this.elbowFixedAtMs = null;
    this.validRepCountedThisAttempt = false;
    this.frequencySeries.set(new Array(30).fill(0));
    this.maxPowerW.set(0);
    this.stopTimer();
    if (this.status() === 'running') {
      this.startTimer();
    }
  }

  togglePause(): boolean {
    if (this.status() !== 'running') return false;
    if (this.paused()) {
      this.paused.set(false);
      if (this.pauseStartMs !== null) {
        this.pausedAccumMs += Date.now() - this.pauseStartMs;
        this.pauseStartMs = null;
      }
      return false;
    } else {
      this.paused.set(true);
      this.pauseStartMs = Date.now();
      return true;
    }
  }

  registerStopHandler(handler: () => void): void {
    this.stopHandler = handler;
  }

  unregisterStopHandler(handler?: () => void): void {
    if (!handler || this.stopHandler === handler) {
      this.stopHandler = null;
    }
  }

  requestStop(): void {
    this.stopRequestVersion.update(v => v + 1);
    if (this.status() === 'running' || this.status() === 'loading') {
      this.stopHandler?.();
    }
  }

  registerStartHandler(handler: () => void): void {
    this.startHandler = handler;
  }

  unregisterStartHandler(handler?: () => void): void {
    if (!handler || this.startHandler === handler) {
      this.startHandler = null;
    }
  }

  requestStart(): void {
    if (this.status() !== 'running' && this.status() !== 'loading') {
      this.startHandler?.();
    }
  }

  setStatus(s: AppStatus): void {
    this.status.set(s);
  }

  setError(msg: string): void {
    this.errorMessage.set(msg);
  }

  formatTime(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  // === Internals ===

  private handleNewRep(delta: number): void {
    const now = Date.now();
    const stamps = [...this.repTimestamps()];
    for (let i = 0; i < delta; i++) {
      stamps.push(now);
      this.sessionRepTimestamps.push(now);
    }
    this.repTimestamps.set(stamps.filter(t => now - t <= 5 * 60_000));
    this.repFlash.set(true);
    if (this.repFlashTimeout) clearTimeout(this.repFlashTimeout);
    this.repFlashTimeout = setTimeout(() => this.repFlash.set(false), 900);
    const recent = stamps.filter(t => now - t <= 4_000);
    if (recent.length >= 2) {
      const dt = (now - recent[0]) / 1000;
      if (dt > 0) {
        const energy = this.kettlebellKg() * this.kettlebellCount() * G * LIFT_HEIGHT_M;
        const watts = (energy * recent.length) / dt;
        if (watts > this.maxPowerW()) this.maxPowerW.set(Math.round(watts));
      }
    }
    this.updateRepsPerMinute();
  }

  private updateRepsPerMinute(): void {
    const start = this.exerciseStartMs;
    if (start === null) return;
    const now = Date.now();
    const elapsedMs = now - start - this.pausedAccumMs;
    const currentMinuteIdx = Math.max(0, Math.floor(elapsedMs / 60_000));
    const buckets: number[] = new Array(currentMinuteIdx + 1).fill(0);
    for (const t of this.sessionRepTimestamps) {
      const idx = Math.floor((t - start) / 60_000);
      if (idx >= 0 && idx < buckets.length) buckets[idx]++;
    }
    this.repsPerMinute.set(buckets);
    this.currentMinuteReps.set(buckets[currentMinuteIdx] ?? 0);
  }

  private startTimer(): void {
    this.stopTimer();
    this.countdown.set(COUNTDOWN_SECONDS);
    this.elapsedSeconds.set(0);
    this.timerRunning.set(false);

    this.countdownIntervalId = setInterval(() => {
      const next = this.countdown() - 1;
      if (next <= 0) {
        this.countdown.set(0);
        if (this.countdownIntervalId !== null) {
          clearInterval(this.countdownIntervalId);
          this.countdownIntervalId = null;
        }
        this.beginElapsed();
      } else {
        this.countdown.set(next);
      }
    }, 1000);
  }

  private beginElapsed(): void {
    // Reset the domain rep counter and any rep state so counting truly starts at zero
    // when the exercise timer begins.
    this.repCounter.reset();
    this.prevRepCount = 0;
    this.prevFailedCount = 0;
    this.repCount.set(0);
    this.failedRepCount.set(0);
    this.repTimestamps.set([]);
    this.sessionRepTimestamps = [];
    this.repsPerMinute.set([]);
    this.currentMinuteReps.set(0);
    this.frequencySeries.set(new Array(30).fill(0));
    this.maxPowerW.set(0);
    this.validRepCountedThisAttempt = false;
    this.exerciseStartMs = Date.now();
    this.pausedAccumMs = 0;
    this.pauseStartMs = null;
    this.timerRunning.set(true);
    this.elapsedIntervalId = setInterval(() => {
      if (this.exerciseStartMs === null) return;
      if (this.paused()) return;
      const secs = Math.floor((Date.now() - this.exerciseStartMs - this.pausedAccumMs) / 1000);
      this.elapsedSeconds.set(secs);
      if (this.durationMode() === 'timer' && secs >= this.timerTotalSeconds()) {
        this.elapsedSeconds.set(this.timerTotalSeconds());
        this.onTimerExpired?.();
      }
    }, 250);
    this.metricsIntervalId = setInterval(() => {
      if (this.paused()) return;
      const series = this.frequencySeries().slice(1);
      series.push(this.frequency());
      this.frequencySeries.set(series);
    }, 2000);
  }

  private stopTimer(): void {
    if (this.countdownIntervalId !== null) {
      clearInterval(this.countdownIntervalId);
      this.countdownIntervalId = null;
    }
    if (this.elapsedIntervalId !== null) {
      clearInterval(this.elapsedIntervalId);
      this.elapsedIntervalId = null;
    }
    if (this.metricsIntervalId !== null) {
      clearInterval(this.metricsIntervalId);
      this.metricsIntervalId = null;
    }
    if (this.repFlashTimeout) {
      clearTimeout(this.repFlashTimeout);
      this.repFlashTimeout = null;
    }
    this.repFlash.set(false);
    this.paused.set(false);
    this.pausedAccumMs = 0;
    this.pauseStartMs = null;
    this.exerciseStartMs = null;
    this.timerRunning.set(false);
    this.countdown.set(0);
    this.elapsedSeconds.set(0);
  }

  private saveSessionToHistory(): void {
    const reps = this.repCount();
    const duration = this.elapsedSeconds();
    if (reps <= 0 && duration <= 0) return;

    const rpmStats = this.computeRpmStats(duration);
    const minuteBuckets = this.repsPerMinute().slice();

    const record: SessionRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toISOString(),
      reps,
      durationSeconds: duration,
      side: this.activeSide(),
      failedReps: this.failedRepCount(),
      kettlebellKg: this.kettlebellKg(),
      kettlebellCount: this.kettlebellCount(),
      minRpm: rpmStats.min,
      maxRpm: rpmStats.max,
      meanRpm: rpmStats.mean,
      repsPerMinute: minuteBuckets,
    };

    this.history.add(record);
  }

  private computeRpmStats(duration: number): { min: number; max: number; mean: number } {
    const stamps = this.sessionRepTimestamps;
    const start = this.exerciseStartMs;
    const totalReps = stamps.length;
    if (totalReps === 0 || duration <= 0 || start === null) {
      return { min: 0, max: 0, mean: 0 };
    }
    const meanRpm = Math.round((totalReps * 60) / duration);
    if (duration < 60) {
      return { min: meanRpm, max: meanRpm, mean: meanRpm };
    }
    const fullMinutes = Math.floor(duration / 60);
    const buckets: number[] = new Array(fullMinutes).fill(0);
    for (const t of stamps) {
      const idx = Math.floor((t - start) / 60_000);
      if (idx >= 0 && idx < fullMinutes) buckets[idx]++;
    }
    const tailSeconds = duration - fullMinutes * 60;
    if (tailSeconds >= 15) {
      const tailStart = start + fullMinutes * 60_000;
      const tailReps = stamps.filter(t => t >= tailStart).length;
      buckets.push(Math.round((tailReps * 60) / tailSeconds));
    }
    return {
      min: Math.min(...buckets),
      max: Math.max(...buckets),
      mean: meanRpm,
    };
  }

  private syncDurationFromSessionFormat(): void {
    this.durationMode.set('timer');
    this.timerTotalSeconds.set(this.sessionFormatDurationSeconds());
  }
}
