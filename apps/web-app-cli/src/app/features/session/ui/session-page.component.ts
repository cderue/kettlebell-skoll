import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActiveSide } from '../../../shared/domain/active-side';
import { ExerciseType } from '../../../shared/domain/exercise-type';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { CameraService } from '../application/camera.service';
import { LiveSessionService, SessionFormat } from '../application/live-session.service';
import { RemoteCameraService } from '../application/remote-camera.service';
import { VideoRecorderService } from '../../recordings/application/video-recorder.service';
import { SettingsService } from '../../settings/application/settings.service';
import { PoseDetectionService, PoseKeypoint } from '../infrastructure/pose-detection.service';
import { RepCounter } from '../domain/rep-counter';
import { RepPhase } from '../domain/rep-phase';

const SKELETON_CONNECTIONS: [string, string][] = [
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
];

const FACE_LANDMARKS = new Set([
  'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer',
  'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear', 'mouth_left', 'mouth_right',
]);

const ARM_CONNECTIONS: Record<string, [string, string][]> = {
  left:  [['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist']],
  right: [['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist']],
};

@Component({
  selector: 'app-session-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './session-page.component.html',
  styleUrl: './session-page.component.scss',
})
export class SessionPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('videoEl', { static: false }) videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('canvasEl', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly i18n = inject(I18nService);
  readonly session = inject(LiveSessionService);
  readonly cameraService = inject(CameraService);
  readonly remoteCamera = inject(RemoteCameraService);
  readonly settings = inject(SettingsService);
  private readonly videoRecorder = inject(VideoRecorderService);
  private readonly poseService = inject(PoseDetectionService);
  private readonly repCounter = inject(RepCounter);

  readonly t = this.i18n.t;
  readonly Math = Math;
  readonly sessionFormats: SessionFormat[] = ['amrap', 'emom', 'for-time', 'tabata'];

  private animFrameId: number | null = null;
  private stream: MediaStream | null = null;
  private recordingCanvas: HTMLCanvasElement | null = null;
  private recordingCtx: CanvasRenderingContext2D | null = null;
  private recordingStream: MediaStream | null = null;
  private readonly stopHandler = () => this.stop();
  private readonly startHandler = () => { void this.startSession(); };

  readonly useRemoteCamera = signal(false);
  readonly remoteQrDataUrl = signal<string | null>(null);
  readonly settingsOpen = signal(false);
  readonly setupTab = signal<'exercise' | 'equipment' | 'camera'>('exercise');
  toggleSettings(): void { this.settingsOpen.update(v => !v); }
  private remoteStreamPromise: Promise<MediaStream> | null = null;

  readonly phaseColor = computed(() => {
    const colors: Record<RepPhase, string> = {
      waiting:   '#6b7280',
      backswing: '#3b82f6',
      drive:     '#f59e0b',
      overhead:  '#10b981',
      descent:   '#8b5cf6',
    };
    return colors[this.session.phase()];
  });

  readonly phaseLabel = computed(() => this.t().phases[this.session.phase()]);

  readonly movementLabel = computed(() =>
    this.session.isMoving() ? this.t().inMovement : this.t().ready
  );

  constructor() {
    this.session.registerStopHandler(this.stopHandler);
    this.session.registerStartHandler(this.startHandler);

    const originalWarn = console.warn.bind(console);
    console.warn = (...args: unknown[]) => {
      const msg = String(args[0] ?? '');
      if (msg.includes('OpenGL') || msg.includes('GL error') || msg.includes('EGL')) return;
      originalWarn(...args);
    };
  }

  ngAfterViewInit(): void {
    // If a session is already running (returning from another page), reattach the loop.
    if (this.session.status() === 'running' && this.stream === null) {
      // We don't have the stream reference; the session was started in this component.
      // On navigation away the component is destroyed → session is stopped in ngOnDestroy.
      // So this branch is never hit, kept for completeness.
    }
  }

  ngOnDestroy(): void {
    this.session.unregisterStopHandler(this.stopHandler);
    this.session.unregisterStartHandler(this.startHandler);
    // Pragmatic choice: navigating away from /session ends the live session.
    if (this.session.status() === 'running') {
      this.stop();
    } else {
      this.cleanupLoop();
    }
  }

  selectSide(side: ActiveSide): void {
    this.session.selectSide(side);
  }

  selectExercise(value: string): void {
    if (value === 'half-snatch' || value === 'swing' || value === 'kb-clean' || value === 'kb-press' || value === 'pull-up' || value === 'chin-up' || value === 'back-squat' || value === 'front-squat' || value === 'deadlift' || value === 'rdl' || value === 'pushup' || value === 'lunges') {
      this.session.selectExercise(value as ExerciseType);
    }
  }

  setDurationMode(mode: 'elapsed' | 'timer'): void {
    this.session.setDurationMode(mode);
  }

  setTimerTotal(seconds: number): void {
    this.session.setTimerTotal(seconds);
  }

  setTimerFromMinutes(value: string | number): void {
    this.session.setTimerFromMinutes(value);
  }

  formatDuration(seconds: number): string {
    return this.session.formatTime(seconds);
  }

  buildSparklinePath(values: number[], width: number, height: number): string {
    if (!values.length) return '';
    const max = Math.max(1, ...values);
    const step = width / Math.max(1, values.length - 1);
    return values
      .map((v, i) => {
        const x = i * step;
        const y = height - (v / max) * height;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  buildSparklineArea(values: number[], width: number, height: number): string {
    const line = this.buildSparklinePath(values, width, height);
    if (!line) return '';
    return `${line} L${width.toFixed(1)},${height.toFixed(1)} L0,${height.toFixed(1)} Z`;
  }

  async testCamera(): Promise<void> {
    if (this.session.status() === 'running' || this.session.status() === 'loading') return;
    this.session.setError('');
    await this.nextTick();
    await this.cameraService.test(
      this.videoRef.nativeElement,
      this.t().cameraTestOk,
      () => this.session.status() === 'idle',
    );
  }

  dismissTestResult(): void {
    this.cameraService.dismissTestResult();
  }

  async start(): Promise<void> {
    this.session.setStatus('loading');
    this.session.setError('');
    try {
      if (this.useRemoteCamera()) {
        // Lazily start hosting if user clicked Start without pre-toggling.
        if (!this.remoteStreamPromise) {
          await this.beginRemoteHosting();
        }
        this.stream = await this.remoteStreamPromise!;
        this.remoteQrDataUrl.set(null);
      } else {
        this.stream = await this.cameraService.acquire();
      }
      await this.nextTick();
      const video = this.videoRef.nativeElement;
      video.srcObject = this.stream;
      await video.play();
      await this.poseService.initialize();
      this.session.beginSession(video.videoHeight || 640, () => this.stop());
      if (this.settings.recordingsEnabled()) {
        const recordingStream = this.ensureRecordingStream(video.videoWidth || 480, video.videoHeight || 640);
        if (recordingStream) {
          this.videoRecorder.startCycle(recordingStream);
        }
      }
      this.detectLoop();
    } catch (err) {
      this.session.setError(err instanceof Error ? err.message : 'Erreur camera ou modele');
      this.session.setStatus('error');
    }
  }

  async startSession(): Promise<void> {
    await this.start();
  }

  stop(): void {
    if (this.session.status() !== 'running' && this.session.status() !== 'loading') {
      return;
    }
    this.cleanupLoop();
    this.videoRecorder.stopCycle();
    this.releaseRecordingStream();
    if (this.useRemoteCamera()) {
      this.remoteCamera.stop();
      this.remoteStreamPromise = null;
      this.remoteQrDataUrl.set(null);
      // Stream tracks come from the peer connection; closing the peer stops them.
      this.stream = null;
    } else {
      this.cameraService.release(this.stream);
      this.stream = null;
    }
    this.poseService.dispose();
    this.session.endSession();
  }

  async toggleRemoteCamera(): Promise<void> {
    if (this.session.status() === 'running' || this.session.status() === 'loading') return;
    if (this.useRemoteCamera()) {
      // Disable: tear down hosting + clear QR.
      this.useRemoteCamera.set(false);
      this.remoteStreamPromise = null;
      this.remoteQrDataUrl.set(null);
      this.remoteCamera.stop();
      return;
    }
    this.useRemoteCamera.set(true);
    await this.beginRemoteHosting();
  }

  cancelRemoteWaiting(): void {
    this.remoteStreamPromise = null;
    this.remoteQrDataUrl.set(null);
    this.remoteCamera.stop();
    this.useRemoteCamera.set(false);
  }

  private async beginRemoteHosting(): Promise<void> {
    this.remoteStreamPromise = this.remoteCamera.startHosting();
    // Surface unhandled errors but don't propagate (start() awaits the same promise).
    this.remoteStreamPromise.catch(err => {
      this.session.setError(err instanceof Error ? err.message : String(err));
    });
    // Once peerId is published, render a QR code for the remote URL.
    for (let i = 0; i < 60 && !this.remoteCamera.peerId(); i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    const url = this.remoteCamera.remoteUrl();
    if (!url) return;
    // QRCode generation disabled for now
    // try {
    //   const QRCode = await import('qrcode');
    //   const dataUrl = await QRCode.toDataURL(url, { width: 280, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } });
    //   this.remoteQrDataUrl.set(dataUrl);
    // } catch {
    //   // QR rendering failed — the URL itself is still shown in the UI.
    // }
  }

  reset(): void {
    this.session.resetSession();
  }

  togglePause(): void {
    const paused = this.session.togglePause();
    if (paused) {
      this.cleanupLoop();
    } else {
      this.detectLoop();
    }
  }

  toggleRecordings(): void {
    this.settings.toggleRecordingsEnabled();
    if (this.session.status() === 'running') {
      if (this.settings.recordingsEnabled() && this.stream) {
        const video = this.videoRef?.nativeElement;
        const recordingStream = this.ensureRecordingStream(video?.videoWidth || 480, video?.videoHeight || 640);
        if (recordingStream) {
          this.videoRecorder.startCycle(recordingStream);
        }
      } else {
        this.videoRecorder.stopCycle();
        this.releaseRecordingStream();
      }
    }
  }

  private cleanupLoop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private detectLoop(): void {
    const video = this.videoRef?.nativeElement;
    const canvas = this.canvasRef?.nativeElement;
    if (!video || !canvas || this.session.status() !== 'running') return;

    const ctx = canvas.getContext('2d')!;
    canvas.width = video.videoWidth || 480;
    canvas.height = video.videoHeight || 640;
    this.session.setFrameHeight(canvas.height);

    const loop = () => {
      if (this.session.status() !== 'running') return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.drawMirroredVideo(ctx, video, canvas.width, canvas.height);

      const keypoints = this.poseService.detectPose(video);
      const mirrored = this.mirrorKeypoints(keypoints, canvas.width);

      if (mirrored.length > 0) {
        this.drawSkeleton(ctx, mirrored);
        this.drawActiveArm(ctx, mirrored);
        this.drawKeypoints(ctx, mirrored);
        const result = this.repCounter.processKeypoints(keypoints);
        this.session.applyDetectionResult(result);
        this.session.setBodyVisible(this.isFullBodyVisible(keypoints, video.videoWidth, video.videoHeight));
      } else {
        this.session.setBodyVisible(false);
      }

      if (this.recordingCtx && this.recordingCanvas) {
        if (this.recordingCanvas.width !== canvas.width || this.recordingCanvas.height !== canvas.height) {
          this.recordingCanvas.width = canvas.width;
          this.recordingCanvas.height = canvas.height;
        }
        this.recordingCtx.clearRect(0, 0, this.recordingCanvas.width, this.recordingCanvas.height);
        this.drawMirroredVideo(this.recordingCtx, video, this.recordingCanvas.width, this.recordingCanvas.height);
        if (mirrored.length > 0) {
          this.drawSkeleton(this.recordingCtx, mirrored);
          this.drawActiveArm(this.recordingCtx, mirrored);
          this.drawKeypoints(this.recordingCtx, mirrored);
        }
        this.drawRecordingOverlay(this.recordingCtx, this.recordingCanvas.width, this.recordingCanvas.height);
      }

      this.animFrameId = requestAnimationFrame(loop);
    };

    loop();
  }

  private mirrorKeypoints(kps: PoseKeypoint[], width: number): PoseKeypoint[] {
    return kps.map(kp => ({ ...kp, x: width - kp.x }));
  }

  /** Heuristic: full body is visible when a head, both shoulders, both hips and both ankles
   * are detected with reasonable confidence and lie within the camera frame bounds. */
  private isFullBodyVisible(kps: PoseKeypoint[], frameW: number, frameH: number): boolean {
    if (!kps.length || frameW <= 0 || frameH <= 0) return false;
    const required = ['nose', 'left_shoulder', 'right_shoulder', 'left_hip', 'right_hip', 'left_ankle', 'right_ankle'];
    const margin = 4;
    for (const name of required) {
      const kp = kps.find(k => k.name === name);
      if (!kp) return false;
      if ((kp.score ?? 0) < 0.5) return false;
      if (kp.x < margin || kp.x > frameW - margin) return false;
      if (kp.y < margin || kp.y > frameH - margin) return false;
    }
    return true;
  }

  private drawKeypoints(ctx: CanvasRenderingContext2D, kps: PoseKeypoint[]): void {
    const activeNames = this.repCounter.activeWristName(this.session.activeSide());
    const base = this.settings.poseLineThickness();
    kps.forEach(kp => {
      if ((kp.score ?? 0) < 0.3) return;
      if (FACE_LANDMARKS.has(kp.name ?? '')) return;
      const isActive = activeNames.some(n => kp.name === n);
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, isActive ? base * 4 : base * 2, 0, 2 * Math.PI);
      ctx.fillStyle = isActive ? this.phaseColor() : '#10b981';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = isActive ? base * 1.25 : base * 0.75;
      ctx.stroke();
    });
  }

  private drawSkeleton(ctx: CanvasRenderingContext2D, kps: PoseKeypoint[]): void {
    const kpMap = new Map(kps.map(k => [k.name, k]));
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
    ctx.lineWidth = this.settings.poseLineThickness();
    SKELETON_CONNECTIONS.forEach(([a, b]) => {
      const ka = kpMap.get(a);
      const kb = kpMap.get(b);
      if (!ka || !kb) return;
      if ((ka.score ?? 0) < 0.3 || (kb.score ?? 0) < 0.3) return;
      ctx.beginPath();
      ctx.moveTo(ka.x, ka.y);
      ctx.lineTo(kb.x, kb.y);
      ctx.stroke();
    });
  }

  private drawActiveArm(ctx: CanvasRenderingContext2D, kps: PoseKeypoint[]): void {
    const side = this.session.activeSide();
    const connections =
      side === 'auto'
        ? [...ARM_CONNECTIONS['left'], ...ARM_CONNECTIONS['right']]
        : ARM_CONNECTIONS[side] ?? [];

    const kpMap = new Map(kps.map(k => [k.name, k]));
    ctx.strokeStyle = this.phaseColor();
    ctx.lineWidth = this.settings.poseLineThickness() * 2;
    ctx.shadowColor = this.phaseColor();
    ctx.shadowBlur = 8;

    connections.forEach(([a, b]) => {
      const ka = kpMap.get(a);
      const kb = kpMap.get(b);
      if (!ka || !kb) return;
      if ((ka.score ?? 0) < 0.3 || (kb.score ?? 0) < 0.3) return;
      ctx.beginPath();
      ctx.moveTo(ka.x, ka.y);
      ctx.lineTo(kb.x, kb.y);
      ctx.stroke();
    });

    ctx.shadowBlur = 0;
  }

  private drawMirroredVideo(
    ctx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    width: number,
    height: number,
  ): void {
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -width, 0, width, height);
    ctx.restore();
  }

  private ensureRecordingStream(width: number, height: number): MediaStream | null {
    if (typeof document === 'undefined') return null;

    if (!this.recordingCanvas) {
      this.recordingCanvas = document.createElement('canvas');
    }

    this.recordingCanvas.width = width;
    this.recordingCanvas.height = height;
    this.recordingCtx = this.recordingCanvas.getContext('2d');
    if (!this.recordingCtx) return null;

    if (!this.recordingStream) {
      this.recordingStream = this.recordingCanvas.captureStream(30);
    }

    return this.recordingStream;
  }

  private releaseRecordingStream(): void {
    if (this.recordingStream) {
      this.recordingStream.getTracks().forEach(track => track.stop());
    }
    this.recordingStream = null;
    this.recordingCtx = null;
    this.recordingCanvas = null;
  }

  private drawRecordingOverlay(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    this.drawRecordingRepCard(ctx, width);
    this.drawRecordingMetrics(ctx, width, height);

    if (this.session.repFlash()) {
      this.drawRecordingValidBadge(ctx, width);
    }

    if (this.session.isLastMinute()) {
      this.drawRecordingLastMinuteBanner(ctx, width, height);
    }
  }

  private drawRecordingRepCard(ctx: CanvasRenderingContext2D, width: number): void {
    const x = 24;
    const y = 24;
    const cardWidth = Math.min(width * 0.38, 300);
    const cardHeight = 144;

    this.fillRoundedRect(ctx, x, y, cardWidth, cardHeight, 24, 'rgba(12, 18, 35, 0.62)');
    this.strokeRoundedRect(ctx, x, y, cardWidth, cardHeight, 24, 'rgba(255,255,255,0.16)', 1);

    const sideBadge = this.getRecordingSideBadge();
    this.fillRoundedRect(ctx, x + cardWidth - 54, y + 12, 40, 40, 12, sideBadge.background);
    ctx.fillStyle = sideBadge.color;
    ctx.font = '800 18px "Inter Tight", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sideBadge.label, x + cardWidth - 34, y + 32);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 88px "Inter Tight", sans-serif';
    ctx.fillText(String(this.session.repCount()), x + 18, y + 96);

    ctx.fillStyle = '#fb923c';
    ctx.font = '800 38px "Inter Tight", sans-serif';
    ctx.fillText(String(this.session.failedRepCount()), x + Math.min(cardWidth - 86, 198), y + 88);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '700 12px "Inter Tight", sans-serif';
    ctx.fillText(this.t().reps, x + 18, y + 122);

    ctx.fillStyle = 'rgba(251,146,60,0.95)';
    ctx.fillText(this.t().failedReps, x + Math.min(cardWidth - 96, 198), y + 122);
  }

  private drawRecordingMetrics(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const gap = 10;
    const cardWidth = Math.min(210, Math.max(172, width * 0.22));
    const smallCardHeight = 86;
    const summaryHeight = 146;
    const x = width - cardWidth - 24;
    let y = 24;

    const metrics = [
      { label: 'Cadence', value: String(this.session.frequency()), sublabel: this.t().repsPerMin },
      { label: this.t().currentMinute, value: String(this.session.currentMinuteReps()), sublabel: this.t().thisMinute },
      { label: this.t().maxPower, value: String(this.session.maxPowerW()), sublabel: this.t().watts },
      { label: this.t().duration, value: this.session.durationDisplayLabel(), sublabel: '' },
    ];

    for (const metric of metrics) {
      this.drawRecordingMetricCard(ctx, x, y, cardWidth, smallCardHeight, metric.label, metric.value, metric.sublabel);
      y += smallCardHeight + gap;
    }

    const summaryY = Math.min(y, Math.max(24, height - summaryHeight - 24));
    this.drawRecordingSummaryCard(ctx, x, summaryY, cardWidth, summaryHeight);
  }

  private drawRecordingMetricCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    value: string,
    sublabel: string,
  ): void {
    this.fillRoundedRect(ctx, x, y, width, height, 18, 'rgba(20, 26, 40, 0.78)');
    this.strokeRoundedRect(ctx, x, y, width, height, 18, 'rgba(173,192,214,0.3)', 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '700 10px "Inter Tight", sans-serif';
    ctx.fillText(label, x + 14, y + 20);

    ctx.fillStyle = '#ffffff';
    ctx.font = value.length > 8
      ? '800 26px "Inter Tight", monospace'
      : '800 34px "Inter Tight", monospace';
    ctx.fillText(value, x + 14, y + 56);

    if (sublabel) {
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.font = '700 9px "Inter Tight", sans-serif';
      ctx.fillText(sublabel, x + 14, y + height - 10);
    }
  }

  private drawRecordingSummaryCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    this.fillRoundedRect(ctx, x, y, width, height, 18, 'rgba(20, 26, 40, 0.78)');
    this.strokeRoundedRect(ctx, x, y, width, height, 18, 'rgba(173,192,214,0.3)', 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '700 10px "Inter Tight", sans-serif';
    ctx.fillText('Resume session', x + 14, y + 18);

    const lines = [
      [this.t().exerciseSelectLabel, this.t().exercises[this.session.exerciseType()]],
      [this.t().activeArm, this.t().sides[this.session.activeSide()]],
      [this.t().kettlebellCountLabel, `${this.session.kettlebellCount()} KB`],
      [this.t().kettlebellWeight, `${this.session.kettlebellKg()} ${this.t().kettlebellWeightUnit}`],
      [this.t().cameraViewLabel, this.t().cameraViews[this.session.cameraView()]],
      ['Rec', this.settings.recordingsEnabled() ? this.t().recordingsToggleOn : this.t().recordingsToggleOff],
    ] as const;

    let lineY = y + 38;
    for (const [label, value] of lines) {
      ctx.fillStyle = 'rgba(255,255,255,0.56)';
      ctx.font = '600 9px "Inter Tight", sans-serif';
      ctx.fillText(label, x + 14, lineY);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "Inter Tight", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(value, x + width - 14, lineY);
      ctx.textAlign = 'left';

      lineY += 17;
    }
  }

  private drawRecordingValidBadge(ctx: CanvasRenderingContext2D, width: number): void {
    const text = this.t().repValid;
    ctx.font = '800 12px "Inter Tight", sans-serif';
    const textWidth = ctx.measureText(text).width;
    const badgeWidth = textWidth + 36;
    const x = 24;
    const y = 184;

    this.fillRoundedRect(ctx, x, y, badgeWidth, 34, 17, '#c6f24a');
    ctx.fillStyle = '#0b1020';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 18, y + 17);
  }

  private drawRecordingLastMinuteBanner(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const bannerWidth = Math.min(width - 60, 420);
    const bannerHeight = 94;
    const x = (width - bannerWidth) / 2;
    const y = (height - bannerHeight) / 2;

    this.fillRoundedRect(ctx, x, y, bannerWidth, bannerHeight, 24, 'rgba(249,115,22,0.9)');
    this.strokeRoundedRect(ctx, x, y, bannerWidth, bannerHeight, 24, 'rgba(255,237,213,0.9)', 2);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '800 28px "Inter Tight", sans-serif';
    ctx.fillText(this.t().lastMinuteWarning, x + bannerWidth / 2, y + 40);
    ctx.font = '800 22px "Inter Tight", monospace';
    ctx.fillText(this.session.durationDisplayLabel(), x + bannerWidth / 2, y + 72);
    ctx.textAlign = 'left';
  }

  private getRecordingSideBadge(): { label: string; background: string; color: string } {
    const activeSide = this.session.activeSide();
    const detectedSide = this.session.detectedSide();
    const side = activeSide === 'auto' ? detectedSide ?? 'auto' : activeSide;

    if (side === 'left') {
      return { label: this.t().sideLetters.left, background: '#1d4ed8', color: '#ffffff' };
    }
    if (side === 'right') {
      return { label: this.t().sideLetters.right, background: '#c6f24a', color: '#0b1020' };
    }
    return { label: this.t().sideLetters.auto, background: '#fbbf24', color: '#0b1020' };
  }

  private fillRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fillStyle: string,
  ): void {
    ctx.save();
    ctx.fillStyle = fillStyle;
    this.roundedRectPath(ctx, x, y, width, height, radius);
    ctx.fill();
    ctx.restore();
  }

  private strokeRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    strokeStyle: string,
    lineWidth: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    this.roundedRectPath(ctx, x, y, width, height, radius);
    ctx.stroke();
    ctx.restore();
  }

  private roundedRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ): void {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  private nextTick(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 100));
  }
}
