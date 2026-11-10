import {
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { CameraService } from '../../session/application/camera.service';
import { RepCounter } from '../../session/domain/rep-counter';
import { PoseKeypoint } from '../../session/domain/keypoint';
import { AudioCueService } from '../../session/infrastructure/audio-cue.service';
import { SettingsService } from '../../settings/application/settings.service';
import { MultiPoseDetectionService } from '../infrastructure/multi-pose-detection.service';
import { WIN_SCORE, determineWinner, GameWinner } from '../domain/games-rules';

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

const PLAYER_COLORS = ['#1e40ff', '#f97316'] as const;

type GameStatus = 'idle' | 'loading' | 'running' | 'finished' | 'error';

@Component({
  selector: 'app-games-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './games-page.component.html',
  styleUrl: './games-page.component.scss',
})
export class GamesPageComponent implements OnDestroy {
  @ViewChild('videoEl', { static: false }) videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('canvasEl', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly i18n = inject(I18nService);
  readonly cameraService = inject(CameraService);
  private readonly poseService = inject(MultiPoseDetectionService);
  private readonly audioCue = inject(AudioCueService);
  private readonly settings = inject(SettingsService);

  readonly t = this.i18n.t;
  readonly WIN_SCORE = WIN_SCORE;

  // One RepCounter per player. We instantiate locally instead of injecting the
  // root singleton to keep two independent state machines.
  private readonly counterP1 = new RepCounter();
  private readonly counterP2 = new RepCounter();

  readonly status = signal<GameStatus>('idle');
  readonly errorMessage = signal('');
  readonly p1Reps = signal(0);
  readonly p1Failed = signal(0);
  readonly p2Reps = signal(0);
  readonly p2Failed = signal(0);
  readonly winner = computed<GameWinner>(() => determineWinner(this.p1Reps(), this.p2Reps()));
  readonly p1Progress = computed(() => Math.min(100, Math.round((this.p1Reps() / WIN_SCORE) * 100)));
  readonly p2Progress = computed(() => Math.min(100, Math.round((this.p2Reps() / WIN_SCORE) * 100)));

  private animFrameId: number | null = null;
  private stream: MediaStream | null = null;
  private prevP1Reps = 0;
  private prevP2Reps = 0;
  private prevWinner: GameWinner = null;
  private p1TorsoX: number | null = null;
  private p2TorsoX: number | null = null;

  constructor() {
    // Both player counters are configured for half-snatch and use the user's
    // settings (elbow lockout angle + minimum hold time). Updating either
    // setting at runtime propagates immediately via these effects.
    this.counterP1.setExerciseType('half-snatch');
    this.counterP2.setExerciseType('half-snatch');
    this.counterP1.setSide('auto');
    this.counterP2.setSide('auto');
    // Games mode: a rep is valid as soon as the wrist reaches overhead with
    // the arm extended at the moment of descent — no 1s lockout hold.
    this.counterP1.setRequireElbowHold(false);
    this.counterP2.setRequireElbowHold(false);
    effect(() => {
      const deg = this.settings.elbowAngleMin();
      this.counterP1.setElbowAngleMin(deg);
      this.counterP2.setElbowAngleMin(deg);
    });
    // Audio feedback: a per-player ping when a rep is validated, plus a
    // victory fanfare the moment a winner is determined.
    effect(() => {
      const reps = this.p1Reps();
      if (reps > this.prevP1Reps) this.audioCue.playPlayerScoreCue(1);
      this.prevP1Reps = reps;
    });
    effect(() => {
      const reps = this.p2Reps();
      if (reps > this.prevP2Reps) this.audioCue.playPlayerScoreCue(2);
      this.prevP2Reps = reps;
    });
    effect(() => {
      const w = this.winner();
      if (w !== null && this.prevWinner === null) {
        this.audioCue.playGameWinCue();
      }
      this.prevWinner = w;
    });
  }

  ngOnDestroy(): void {
    this.stop();
  }

  async start(): Promise<void> {
    if (this.status() === 'loading' || this.status() === 'running') return;
    this.errorMessage.set('');
    this.status.set('loading');
    this.resetCounters();
    try {
      this.stream = await this.cameraService.acquire();
      await this.nextTick();
      const video = this.videoRef.nativeElement;
      video.srcObject = this.stream;
      await video.play();
      await this.poseService.initialize();
      this.counterP1.setFrameHeight(video.videoHeight || 640);
      this.counterP2.setFrameHeight(video.videoHeight || 640);
      this.status.set('running');
      this.detectLoop();
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Camera or model error');
      this.status.set('error');
      this.cleanupStream();
    }
  }

  stop(): void {
    this.cleanupLoop();
    this.cleanupStream();
    this.poseService.dispose();
    if (this.status() === 'running' || this.status() === 'loading') {
      this.status.set('idle');
    }
  }

  reset(): void {
    this.resetCounters();
    if (this.status() === 'finished') {
      this.status.set('idle');
    }
  }

  private resetCounters(): void {
    this.counterP1.reset();
    this.counterP2.reset();
    this.p1Reps.set(0);
    this.p1Failed.set(0);
    this.p2Reps.set(0);
    this.p2Failed.set(0);
    this.prevP1Reps = 0;
    this.prevP2Reps = 0;
    this.prevWinner = null;
    this.p1TorsoX = null;
    this.p2TorsoX = null;
  }

  private cleanupStream(): void {
    this.cameraService.release(this.stream);
    this.stream = null;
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
    if (!video || !canvas || this.status() !== 'running') return;

    const ctx = canvas.getContext('2d')!;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 800;
    this.counterP1.setFrameHeight(canvas.height);
    this.counterP2.setFrameHeight(canvas.height);

    const loop = () => {
      if (this.status() !== 'running') return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
      ctx.restore();

      const poses = this.poseService.detectPoses(video);

      if (poses.length > 0) {
        // Assign poses to players using persistent identity tracking, NOT a
        // naive per-frame torsoX sort. Without this, MediaPipe re-ordering
        // (or a brief dropout of one pose) flips P1 and P2 between frames,
        // which feeds each RepCounter pose data from the *other* player and
        // causes nearly every attempt to fall through as failed.
        const { p1Pose, p2Pose } = this.assignPoses(poses);

        if (p1Pose) {
          this.p1TorsoX = torsoX(p1Pose);
          const mirrored = this.mirrorKeypoints(p1Pose, canvas.width);
          this.drawPersonSkeleton(ctx, mirrored, PLAYER_COLORS[0]);
          if (this.winner() === null) {
            const r = this.counterP1.processKeypoints(p1Pose);
            this.p1Reps.set(r.count);
            this.p1Failed.set(r.failed);
          }
        }
        if (p2Pose) {
          this.p2TorsoX = torsoX(p2Pose);
          const mirrored = this.mirrorKeypoints(p2Pose, canvas.width);
          this.drawPersonSkeleton(ctx, mirrored, PLAYER_COLORS[1]);
          if (this.winner() === null) {
            const r = this.counterP2.processKeypoints(p2Pose);
            this.p2Reps.set(r.count);
            this.p2Failed.set(r.failed);
          }
        }

        if (this.winner() !== null && this.status() === 'running') {
          this.status.set('finished');
          this.cleanupLoop();
          return;
        }
      }

      this.animFrameId = requestAnimationFrame(loop);
    };

    loop();
  }

  private mirrorKeypoints(kps: PoseKeypoint[], width: number): PoseKeypoint[] {
    return kps.map(kp => ({ ...kp, x: width - kp.x }));
  }

  /**
   * Assigns the (1 or 2) detected poses to Player 1 and Player 2 based on
   * which player each pose is closest to (by torsoX) on the previous frame.
   *
   * On the first frame (no anchors yet), Player 1 is the pose with the larger
   * torsoX (left side of the mirrored display) and Player 2 the smaller one.
   *
   * If only one pose is detected, it is assigned to whichever player it is
   * closer to — the other player's RepCounter receives no update for the
   * frame, which is the correct behavior (no spurious phase transitions).
   */
  private assignPoses(poses: PoseKeypoint[][]): {
    p1Pose: PoseKeypoint[] | undefined;
    p2Pose: PoseKeypoint[] | undefined;
  } {
    if (poses.length === 0) return { p1Pose: undefined, p2Pose: undefined };

    if (this.p1TorsoX === null && this.p2TorsoX === null) {
      const sorted = [...poses].sort((a, b) => torsoX(b) - torsoX(a));
      return { p1Pose: sorted[0], p2Pose: sorted[1] };
    }

    if (poses.length === 1) {
      const x = torsoX(poses[0]);
      const d1 = this.p1TorsoX !== null ? Math.abs(x - this.p1TorsoX) : Infinity;
      const d2 = this.p2TorsoX !== null ? Math.abs(x - this.p2TorsoX) : Infinity;
      return d1 <= d2
        ? { p1Pose: poses[0], p2Pose: undefined }
        : { p1Pose: undefined, p2Pose: poses[0] };
    }

    // Two (or more) poses: pick the assignment that minimizes total
    // displacement from the previous frame's anchors.
    const a = poses[0];
    const b = poses[1];
    const ax = torsoX(a);
    const bx = torsoX(b);
    const p1x = this.p1TorsoX ?? (ax > bx ? ax : bx);
    const p2x = this.p2TorsoX ?? (ax > bx ? bx : ax);
    const costAB = Math.abs(ax - p1x) + Math.abs(bx - p2x);
    const costBA = Math.abs(bx - p1x) + Math.abs(ax - p2x);
    return costAB <= costBA
      ? { p1Pose: a, p2Pose: b }
      : { p1Pose: b, p2Pose: a };
  }

  private drawPersonSkeleton(
    ctx: CanvasRenderingContext2D,
    kps: PoseKeypoint[],
    color: string,
  ): void {
    const kpMap = new Map(kps.map(k => [k.name, k]));
    const base = this.settings.poseLineThickness();
    ctx.strokeStyle = color;
    ctx.lineWidth = base * 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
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
    ctx.shadowBlur = 0;

    kps.forEach(kp => {
      if ((kp.score ?? 0) < 0.3) return;
      if (FACE_LANDMARKS.has(kp.name ?? '')) return;
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, base * 2.5, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = base * 0.75;
      ctx.stroke();
    });
  }

  private nextTick(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 100));
  }
}

function torsoX(kps: PoseKeypoint[]): number {
  const ls = kps.find(k => k.name === 'left_shoulder');
  const rs = kps.find(k => k.name === 'right_shoulder');
  if (ls && rs) return (ls.x + rs.x) / 2;
  if (ls) return ls.x;
  if (rs) return rs.x;
  return 0;
}
