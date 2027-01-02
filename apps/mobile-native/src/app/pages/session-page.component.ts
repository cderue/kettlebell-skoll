import { Component, NO_ERRORS_SCHEMA, NgZone, OnDestroy, computed, inject, signal } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { Router } from '@angular/router';
import { Application, EventData, Utils, action } from '@nativescript/core';
import '../shared/mediapipe-pose-view';
import type { MediaPipeKeypoint, MediaPipePoseView } from '../shared/mediapipe-pose-view';
import { ALL_EXERCISE_TYPES, ExerciseType, HistoryService, PoseKeypoint, RepCounter, RepPhase, SessionFormat, SessionPreferencesService, SettingsService } from '@demo-workspace-cliwrap/shared-core';

declare const android: any;

interface PosePoint {
  left: number;
  top: number;
}

const KEEP_SCREEN_ON_FLAG = 0x00000080;
const SLIDER_TRACK_COLOR = '#23283a';
const SLIDER_FILL_COLOR = '#6d75f6';
const EXERCISE_LABELS: Record<ExerciseType, string> = {
  'half-snatch': 'Half Snatch',
  swing: 'Swing',
  'kb-clean': 'KB Clean',
  'kb-press': 'KB Press',
  'pull-up': 'Traction (pronation)',
  'chin-up': 'Traction (supination)',
  'back-squat': 'Back Squat',
  'front-squat': 'Front Squat',
  deadlift: 'Soulevé de terre',
  rdl: 'Soulevé de terre roumain',
  pushup: 'Pompes',
  lunges: 'Fentes',
};

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './session-page.component.html',
  styleUrl: './shared.css',
})
export class SessionPageComponent implements OnDestroy {
  readonly cameraPosition = 'front' as const;
  readonly sessionFormats: readonly SessionFormat[] = ['amrap', 'emom', 'for-time', 'tabata'];
  readonly exerciseLabel = computed(() => EXERCISE_LABELS[this.settings.exerciseType()]);
  readonly kettlebellCountLabel = computed(() => this.kettlebellCount() + ' KB');
  readonly prefs = inject(SessionPreferencesService);
  readonly settings = inject(SettingsService);
  private readonly history = inject(HistoryService);
  private readonly repCounter = inject(RepCounter);
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);
  readonly activeSide = signal<'left' | 'auto' | 'right'>('auto');
  readonly kettlebellCount = signal<1 | 2>(1);
  readonly kettlebellKg = signal(24);
  readonly isRunning = signal(false);
  readonly isCounting = signal(false);
  readonly isPaused = signal(false);
  readonly countdown = signal(0);
  readonly elapsedSeconds = signal(0);
  readonly reps = signal(0);
  readonly poseVisible = signal(false);
  readonly posePoints = signal<PosePoint[]>([]);
  readonly cameraError = signal('');
  readonly movementCue = signal('Stand where your full body is visible');
  readonly summary = computed(() => `${this.activeSide()} · ${this.kettlebellCount()} KB · ${this.kettlebellKg()} kg`);
  readonly sessionFormatTitle = computed(() => {
    switch (this.prefs.sessionFormat()) {
      case 'for-time': return 'FOR TIME';
      default: return this.prefs.sessionFormat().toUpperCase();
    }
  });
  readonly sessionFormatSummary = computed(() => {
    switch (this.prefs.sessionFormat()) {
      case 'amrap': return `${this.prefs.amrapMinutes()} min AMRAP`;
      case 'emom': return `${this.prefs.emomMinutes()} min · ${this.prefs.emomWorkSeconds()}s work / min`;
      case 'for-time': return `${this.prefs.forTimeTargetReps()} reps · cap ${this.prefs.forTimeTimeCapMinutes()} min`;
      case 'tabata': return `${this.prefs.tabataRounds()} rounds · ${this.prefs.tabataWorkSeconds()}s/${this.prefs.tabataRestSeconds()}s`;
    }
  });
  readonly movementOptionsSummary = computed(() => {
    return `${this.exerciseLabel()} · ${this.kettlebellCount()} KB · ${this.kettlebellKg()} kg`;
  });
  readonly cameraSettingsSummary = computed(() => {
    return `Main: ${this.activeSide()} · Camera View: ${this.cameraView ? (this.cameraView.cameraPosition === 'front' ? 'Face' : 'Profile') : 'N/A'}`;
  });
  readonly elapsedLabel = computed(() => {
    const minutes = Math.floor(this.elapsedSeconds() / 60).toString().padStart(2, '0');
    const seconds = (this.elapsedSeconds() % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  });
  private timerId: ReturnType<typeof setInterval> | null = null;
  private countdownTimerId: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private cameraView: MediaPipePoseView | null = null;

  setWeight(value: number): void {
    this.ngZone.run(() => this.kettlebellKg.set(Math.min(48, Math.max(2, Math.round(value)))));
  }

  async pickExercise(): Promise<void> {
    const options = ALL_EXERCISE_TYPES.map(type => EXERCISE_LABELS[type]);
    const result = await action({
      title: 'Choisir un exercice',
      cancelButtonText: 'Annuler',
      actions: options,
    });
    const index = options.indexOf(result);
    if (index === -1) return;
    this.ngZone.run(() => this.settings.setExerciseType(ALL_EXERCISE_TYPES[index]));
  }

  async pickKettlebellCount(): Promise<void> {
    const options: Array<'1 KB' | '2 KB'> = ['1 KB', '2 KB'];
    const result = await action({
      title: 'Nombre de kettlebells',
      cancelButtonText: 'Annuler',
      actions: options,
    });
    const index = options.indexOf(result as '1 KB' | '2 KB');
    if (index === -1) return;
    this.ngZone.run(() => this.kettlebellCount.set(index === 0 ? 1 : 2));
  }

  /** Draws a thick rounded track + ring thumb so the slider matches the design reference. */
  styleSlider(event: EventData): void {
    // Deferred: NativeScript's own CSS pass (color/background-color) can run
    // right after `loaded` and would otherwise reset our custom drawables.
    setTimeout(() => {
      try {
        const seekBar = (event.object as any).android;
        if (!seekBar) return;
        const dp = (value: number) => Utils.layout.toDevicePixels(value);

        const track = new android.graphics.drawable.GradientDrawable();
        track.setColor(android.graphics.Color.parseColor(SLIDER_TRACK_COLOR));
        track.setCornerRadius(dp(4));

        const fill = new android.graphics.drawable.GradientDrawable();
        fill.setColor(android.graphics.Color.parseColor(SLIDER_FILL_COLOR));
        fill.setCornerRadius(dp(4));
        const clip = new android.graphics.drawable.ClipDrawable(fill, android.view.Gravity.LEFT, android.graphics.drawable.ClipDrawable.HORIZONTAL);

        // Plain JS arrays don't auto-marshal to Java object arrays; a real
        // native array is required for the Drawable[] constructor argument.
        const layers = (Array as any).create(android.graphics.drawable.Drawable, 2);
        layers[0] = track;
        layers[1] = clip;
        const layerDrawable = new android.graphics.drawable.LayerDrawable(layers);
        layerDrawable.setId(0, android.R.id.background);
        layerDrawable.setId(1, android.R.id.progress);
        seekBar.setProgressDrawable(layerDrawable);

        const thumb = new android.graphics.drawable.GradientDrawable();
        thumb.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        thumb.setColor(android.graphics.Color.WHITE);
        thumb.setStroke(dp(3), android.graphics.Color.parseColor(SLIDER_FILL_COLOR));
        thumb.setSize(dp(22), dp(22));
        seekBar.setThumb(thumb);
      } catch (error) {
        console.error('[styleSlider] failed', error);
      }
    }, 0);
  }

  startSession(): void {
    this.ngZone.run(() => {
      if (this.isRunning()) return;
      this.cameraError.set('');
      this.elapsedSeconds.set(0);
      this.reps.set(0);
      this.poseVisible.set(false);
      this.posePoints.set([]);
      this.isPaused.set(false);
      this.repCounter.setExerciseType(this.settings.exerciseType());
      this.repCounter.setCameraView(this.settings.cameraView());
      this.repCounter.setSide(this.activeSide());
      this.repCounter.setElbowHoldMs(this.settings.elbowHoldMs());
      this.repCounter.setElbowAngleMin(this.settings.elbowAngleMin());
      this.repCounter.setRequireElbowHold(true);
      this.repCounter.reset();
      this.setKeepScreenOn(true);
      this.isRunning.set(true);
    });
  }

  async onCameraLoaded(event: EventData): Promise<void> {
    this.cameraView = event.object as MediaPipePoseView;
    try {
      if (!this.cameraView.hasCameraPermission()) {
        await this.cameraView.requestCameraPermission();
      }
      await this.startPreviewWithRetry();
      this.ngZone.run(() => this.startCountdown());
    } catch (error) {
      console.error('[onCameraLoaded] camera failed to start', error);
      this.ngZone.run(() => {
        this.stopTimer();
        this.cameraError.set(`Impossible de démarrer la caméra : ${(error as any)?.message ?? error}`);
      });
    }
  }

  /** Samsung's face-unlock service briefly holds the front camera on wake; retry once before failing. */
  private async startPreviewWithRetry(): Promise<void> {
    try {
      await this.cameraView!.startPreview();
    } catch (error) {
      console.error('[onCameraLoaded] first camera attempt failed, retrying', error);
      await new Promise(resolve => setTimeout(resolve, 500));
      await this.cameraView!.startPreview();
    }
  }

  onPoseDetected(event: EventData & { data: MediaPipeKeypoint[] }): void {
    if (!this.isCounting()) return;
    const landmarks = event.data;
    if (!landmarks?.length) {
      this.ngZone.run(() => {
        this.poseVisible.set(false);
        this.posePoints.set([]);
        this.movementCue.set('Move your full body into the camera frame');
      });
      return;
    }
    this.ngZone.run(() => {
      this.poseVisible.set(true);
      this.posePoints.set(this.mapPosePoints(landmarks));
      const result = this.repCounter.processKeypoints(this.toPoseKeypoints(landmarks));
      this.reps.set(result.count);
      this.movementCue.set(this.cueForPhase(result.phase));
    });
  }

  private startCountdown(): void {
    this.stopCountdown();
    this.countdown.set(3);
    this.countdownTimerId = setInterval(() => {
      const next = this.countdown() - 1;
      this.countdown.set(next);
      if (next <= 0) {
        this.stopCountdown();
        this.beginCounting();
      }
    }, 1000);
  }

  private beginCounting(): void {
    this.startedAt = Date.now();
    this.isCounting.set(true);
    this.startSessionTimer();
    this.movementCue.set(this.settings.exerciseType() === 'swing' ? 'Find the bottom position' : 'Hold the rack position');
  }

  togglePause(): void {
    this.ngZone.run(() => {
      if (!this.isRunning() || !this.isCounting() && !this.isPaused()) return;
      if (this.isPaused()) {
        this.startedAt = Date.now() - this.elapsedSeconds() * 1000;
        this.isPaused.set(false);
        this.isCounting.set(true);
        this.startSessionTimer();
        return;
      }
      this.updateElapsedTime();
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      this.isCounting.set(false);
      this.isPaused.set(true);
      this.poseVisible.set(false);
      this.posePoints.set([]);
    });
  }

  private startSessionTimer(): void {
    this.timerId = setInterval(() => {
      this.updateElapsedTime();
    }, 1000);
  }

  private updateElapsedTime(): void {
    this.elapsedSeconds.set(Math.floor((Date.now() - this.startedAt) / 1000));
  }

  finishSession(): void {
    this.ngZone.run(() => {
      if (!this.isRunning()) return;
      if (this.isCounting()) this.updateElapsedTime();
      const durationSeconds = this.isCounting() || this.isPaused()
        ? Math.max(1, this.elapsedSeconds())
        : 0;
      this.stopTimer();
      this.history.add({
        id: `${Date.now()}`,
        date: new Date().toISOString(),
        reps: this.reps(),
        failedReps: this.repCounter.failed,
        durationSeconds,
        side: this.activeSide(),
        kettlebellKg: this.kettlebellKg(),
        kettlebellCount: this.kettlebellCount(),
      });
      void this.router.navigateByUrl('/history');
    });
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private stopTimer(): void {
    this.stopCountdown();
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.cameraView?.stopPreview();
    this.cameraView = null;
    this.setKeepScreenOn(false);
    this.isCounting.set(false);
    this.isPaused.set(false);
    this.poseVisible.set(false);
    this.posePoints.set([]);
    this.isRunning.set(false);
  }

  private stopCountdown(): void {
    if (this.countdownTimerId !== null) {
      clearInterval(this.countdownTimerId);
      this.countdownTimerId = null;
    }
    this.countdown.set(0);
  }

  private setKeepScreenOn(enabled: boolean): void {
    const activity = Application.android.foregroundActivity ?? Application.android.startActivity;
    if (!activity) return;
    if (enabled) {
      activity.getWindow().addFlags(KEEP_SCREEN_ON_FLAG);
    } else {
      activity.getWindow().clearFlags(KEEP_SCREEN_ON_FLAG);
    }
  }

  private toPoseKeypoints(landmarks: MediaPipeKeypoint[]): PoseKeypoint[] {
    // MediaPipe landmarks are already normalized to [0,1]; feed them straight
    // through with frameHeight=1 so RepCounter's normY math is a no-op.
    this.repCounter.setFrameHeight(1);
    return landmarks.map(item => ({
      x: item.x,
      y: item.y,
      score: item.visibility,
      name: item.name,
    }));
  }

  private cueForPhase(phase: RepPhase): string {
    switch (phase) {
      case 'drive': return 'Continuez le mouvement';
      case 'overhead': return 'Verrouillez en haut';
      case 'descent': return 'Redescendez sous contrôle';
      case 'backswing': return this.settings.exerciseType() === 'swing' ? 'Revenez en position basse' : 'Préparez la prochaine répétition';
      default: return 'Placez-vous en position de départ';
    }
  }

  private mapPosePoints(landmarks: MediaPipeKeypoint[]): PosePoint[] {
    const view = this.cameraView;
    if (!view) return [];
    const size = view.getActualSize();
    const width = Utils.layout.toDeviceIndependentPixels(size.width);
    const height = Utils.layout.toDeviceIndependentPixels(size.height);
    return landmarks
      .map(item => ({
        left: item.x * width - 4,
        top: item.y * height - 4,
      }));
  }
}
