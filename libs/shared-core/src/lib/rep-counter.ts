import { ActiveSide, CameraView, DEFAULT_CAMERA_VIEW, ExerciseType } from './shared-core.models';
import { HalfSnatchPhaseUpdate, HalfSnatchRepMachine } from './half-snatch-rep-machine';
import { PoseKeypoint } from './keypoint';
import {
  activeWrist,
  computeElbowAngleDeg,
  computeHipKneeGap,
  computeSternumAndChin,
  isWristTouchingTorso,
} from './pose-metrics';
import {
  BACKSWING_THRESHOLD,
  CHIN_FALLBACK,
  CLEAN_RACK_THRESHOLD,
  CLEAN_RACK_THRESHOLD_PROFILE,
  LIFT_BOTTOM_WRIST,
  LIFT_TOP_WRIST,
  LUNGE_DEPTH_GAP,
  LUNGE_TOP_GAP,
  OVERHEAD_THRESHOLD,
  OVERHEAD_THRESHOLD_PROFILE,
  PRESS_RACK_THRESHOLD,
  PRESS_RACK_THRESHOLD_PROFILE,
  PULLUP_BOTTOM_GAP,
  PULLUP_TOP_GAP,
  PUSHUP_BOTTOM_ANGLE,
  PUSHUP_TOP_ANGLE,
  RepPhase,
  SCORE_THRESHOLD,
  SQUAT_DEPTH_GAP,
  SQUAT_TOP_GAP,
  STERNUM_FALLBACK,
  SWING_TOP_THRESHOLD,
} from './rep-phase';

/**
 * Pure phase machine for the half-snatch movement.
 * Domain service: no DOM, no localStorage, no infrastructure dependencies.
 *
 * Rep validity rule (half-snatch):
 *   A rep is VALID when, during a single attempt, the kettlebell:
 *     1. reaches the overhead zone (wrist above OVERHEAD_THRESHOLD), AND
 *     2. the lifter holds the elbow extended (angle ≥ `elbowAngleMin`)
 *        for a cumulative `elbowHoldMs`, AND
 *     3. the wrist then descends below the chin line.
 *   Any cycle that doesn't meet all three counts as FAILED.
 */
export class RepCounter {
  private repCount = 0;
  private failedCount = 0;
  private phase: RepPhase = 'waiting';
  private frameHeight = 480;
  private side: ActiveSide = 'auto';
  private sternumNormY = STERNUM_FALLBACK;
  private chinNormY = CHIN_FALLBACK;
  private elbowHoldMs = 1000;
  private elbowAngleMin = 165;
  private requireElbowHold = true;
  private overheadStartMs: number | null = null;
  private overheadHeldMs = 0;
  private elbowExtendedStartMs: number | null = null;
  private elbowExtendedHeldMs = 0;
  private attemptInProgress = false;
  private reachedOverhead = false;
  private lockedWristName: string | null = null;
  private lastWristName: string | null = null;
  private currentElbowAngleDeg: number | null = null;
  private exerciseType: ExerciseType = 'half-snatch';
  private cameraView: CameraView = DEFAULT_CAMERA_VIEW;
  private armTouchedTorso = false;
  private readonly halfSnatchRepMachine = new HalfSnatchRepMachine();

  reset(): void {
    this.repCount = 0;
    this.failedCount = 0;
    this.phase = 'waiting';
    this.overheadStartMs = null;
    this.overheadHeldMs = 0;
    this.elbowExtendedStartMs = null;
    this.elbowExtendedHeldMs = 0;
    this.attemptInProgress = false;
    this.reachedOverhead = false;
    this.lockedWristName = null;
    this.lastWristName = null;
    this.currentElbowAngleDeg = null;
    this.armTouchedTorso = false;
    this.halfSnatchRepMachine.reset();
  }

  setSide(s: ActiveSide): void {
    this.side = s;
    this.reset();
  }

  setExerciseType(t: ExerciseType): void {
    if (this.exerciseType === t) return;
    this.exerciseType = t;
    this.reset();
  }

  getExerciseType(): ExerciseType {
    return this.exerciseType;
  }

  /**
   * Camera viewing angle for the lifter.
   *
   * In `'profile'` mode (sagittal view) the elbow angle measurement is
   * unreliable due to perspective foreshortening — the upper arm projects
   * toward the camera, making the joint look more flexed than it actually
   * is. We therefore disable the elbow-extension hold gate for half-snatch
   * reps in profile mode (a rep is valid as soon as the wrist reaches the
   * overhead zone and then descends), and we relax the overhead threshold
   * slightly to account for the typical side-on framing.
   */
  setCameraView(v: CameraView): void {
    if (this.cameraView === v) return;
    this.cameraView = v;
    this.reset();
  }

  getCameraView(): CameraView {
    return this.cameraView;
  }

  private overheadThreshold(): number {
    return this.cameraView === 'profile' ? OVERHEAD_THRESHOLD_PROFILE : OVERHEAD_THRESHOLD;
  }

  setFrameHeight(h: number): void {
    this.frameHeight = h;
  }

  setElbowHoldMs(ms: number): void {
    this.elbowHoldMs = Math.max(0, ms);
  }

  /**
   * Minimum elbow angle (in degrees) above which the arm is considered
   * "fully extended" for the purpose of accumulating the lockout hold time.
   */
  setElbowAngleMin(deg: number): void {
    this.elbowAngleMin = Math.max(0, Math.min(180, deg));
  }

  /**
   * When true (default), a half-snatch rep is valid only if the arm stays
   * extended for at least `elbowHoldMs`. When false (e.g. Games mode), a rep
   * is valid as soon as the wrist reaches overhead AND the arm is extended at
   * the moment the wrist starts descending — no hold time required.
   */
  setRequireElbowHold(b: boolean): void {
    this.requireElbowHold = b;
  }

  processKeypoints(keypoints: PoseKeypoint[]): { count: number; failed: number; phase: RepPhase } {
    const wrist = activeWrist(keypoints, this.side, this.attemptInProgress, this.lockedWristName);
    if (!wrist) return { count: this.repCount, failed: this.failedCount, phase: this.phase };
    this.lastWristName = wrist.name ?? this.lastWristName;

    const sternumAndChin = computeSternumAndChin(keypoints, this.frameHeight, this.sternumNormY, this.chinNormY);
    this.sternumNormY = sternumAndChin.sternumNormY;
    this.chinNormY = sternumAndChin.chinNormY;
    const normY = wrist.y / this.frameHeight;
    const elbowAngleDeg = computeElbowAngleDeg(keypoints, wrist.name ?? null, this.currentElbowAngleDeg);
    this.currentElbowAngleDeg = elbowAngleDeg;
    const wasInProgress = this.attemptInProgress;
    if (this.exerciseType === 'swing') {
      this.updateSwingPhase(normY, wrist, keypoints);
    } else if (this.exerciseType === 'kb-clean') {
      this.updateCleanPhase(normY);
    } else if (this.exerciseType === 'kb-press') {
      this.updatePressPhase(normY);
    } else if (this.exerciseType === 'pull-up' || this.exerciseType === 'chin-up') {
      this.updatePullupPhase(normY, keypoints);
    } else if (this.exerciseType === 'back-squat' || this.exerciseType === 'front-squat') {
      this.updateSquatPhase(keypoints);
    } else if (this.exerciseType === 'lunges') {
      this.updateLungePhase(keypoints);
    } else if (this.exerciseType === 'pushup') {
      this.updatePushupPhase(keypoints);
    } else if (this.exerciseType === 'deadlift' || this.exerciseType === 'rdl') {
      this.updateLiftPhase(normY);
    } else if (this.exerciseType === 'half-snatch') {
      this.applyHalfSnatchPhaseUpdate(this.halfSnatchRepMachine.updatePhase({
        phase: this.phase,
        attemptInProgress: this.attemptInProgress,
        normY,
        elbowAngleDeg,
        elbowAngleMin: this.elbowAngleMin,
        cameraView: this.cameraView,
        overheadThreshold: this.overheadThreshold(),
      }));
    } else {
      this.updatePhase(normY);
    }
    if (!wasInProgress && this.attemptInProgress) {
      this.lockedWristName = wrist.name ?? null;
    }
    if (!this.attemptInProgress) {
      this.lockedWristName = null;
    }
    this.updateElbowExtensionHold();
    if (this.exerciseType === 'half-snatch' && this.halfSnatchRepMachine.shouldCompleteOverheadHold({
      phase: this.phase,
      attemptInProgress: this.attemptInProgress,
      reachedOverhead: this.reachedOverhead,
      requireElbowHold: this.requireElbowHold,
      cameraView: this.cameraView,
      elbowExtendedHeldMs: this.elbowExtendedHeldMs,
      elbowHoldMs: this.elbowHoldMs,
    })) {
      this.completeAttempt();
    }
    return { count: this.repCount, failed: this.failedCount, phase: this.phase };
  }

  /** Angle (in degrees) at the elbow joint of the active arm, computed from the latest frame. */
  getElbowAngleDeg(): number | null {
    return this.currentElbowAngleDeg;
  }

  activeWristName(side: ActiveSide): string[] {
    if (side === 'left') return ['left_wrist'];
    if (side === 'right') return ['right_wrist'];
    return ['left_wrist', 'right_wrist'];
  }

  private updatePhase(normY: number): void {
    const overheadThreshold = this.overheadThreshold();
    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY <= overheadThreshold) {
          this.startAttempt();
          this.enterOverhead();
        } else if (normY <= BACKSWING_THRESHOLD) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (normY <= overheadThreshold) {
          this.enterOverhead();
        } else if (normY >= BACKSWING_THRESHOLD) {
          // never reached overhead and dropped back to hip → failed attempt
          this.completeAttempt();
        }
        break;

      case 'overhead':
        if (normY <= overheadThreshold) {
          // wrist still locked overhead → keep accumulating hold time
          this.accumulateOverheadHold();
        } else {
          // wrist left the overhead zone → freeze the hold timer
          if (this.overheadStartMs !== null) {
            this.accumulateOverheadHold();
            this.overheadStartMs = null;
          }
          if (normY > this.chinNormY) {
            // descended below the chin → close the rep (validity decided by hold)
            this.completeAttempt();
          } else {
            this.phase = 'descent';
          }
        }
        break;

      case 'descent':
        if (normY <= overheadThreshold) {
          this.enterOverhead();
        } else if (normY > this.chinNormY) {
          this.completeAttempt();
        }
        break;
    }
  }

  private applyHalfSnatchPhaseUpdate(update: HalfSnatchPhaseUpdate): void {
    if (update.startAttempt) {
      this.startAttempt();
    }
    if (update.enterOverhead) {
      this.enterOverhead();
    } else if (update.completeAttempt) {
      this.completeAttempt();
    } else if (update.phase) {
      this.phase = update.phase;
    }
  }

  /**
   * Phase machine for the kettlebell swing.
   *   bottom (backswing) → drive → top-of-swing → descent → bottom
   *
   * A rep is **valid** iff the wrist reached the top zone (~shoulder line) AND
   * during the descent it brushed the torso (the cue we use to detect that the
   * lifter is hiking the bell back through the legs rather than dropping it
   * straight down).
   */
  private updateSwingPhase(normY: number, wrist: PoseKeypoint, keypoints: PoseKeypoint[]): void {
    // Sample torso contact every frame the attempt is in progress, irrespective
    // of the current phase, so a wrist that brushes the body during the
    // descent is captured even when the phase transitions in the same tick.
    if (this.attemptInProgress && isWristTouchingTorso(wrist, keypoints)) {
      this.armTouchedTorso = true;
    }

    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY <= SWING_TOP_THRESHOLD) {
          this.startAttempt();
          this.enterSwingTop();
        } else if (normY <= BACKSWING_THRESHOLD) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (normY <= SWING_TOP_THRESHOLD) {
          this.enterSwingTop();
        } else if (normY >= BACKSWING_THRESHOLD) {
          this.completeAttempt();
        }
        break;

      case 'overhead':
        // 'overhead' here represents "top of swing".
        if (normY > SWING_TOP_THRESHOLD) {
          this.phase = 'descent';
          if (normY >= BACKSWING_THRESHOLD) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        if (normY <= SWING_TOP_THRESHOLD) {
          this.enterSwingTop();
        } else if (normY >= BACKSWING_THRESHOLD) {
          this.completeAttempt();
        }
        break;
    }
  }

  private enterSwingTop(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  /**
   * Phase machine for the kettlebell clean.
   *   bottom (backswing/floor) → drive → rack (top) → descent → bottom
   *
   * The clean tops out with the bell racked at the shoulder (NOT overhead),
   * so the "top" zone is the rack threshold rather than the overhead one.
   * A rep is **valid** iff the wrist reached the rack zone before returning
   * to the bottom.
   */
  private updateCleanPhase(normY: number): void {
    const top = this.cleanRackThreshold();
    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY <= top) {
          this.startAttempt();
          this.enterCleanRack();
        } else if (normY <= BACKSWING_THRESHOLD) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (normY <= top) {
          this.enterCleanRack();
        } else if (normY >= BACKSWING_THRESHOLD) {
          // never reached rack → failed attempt
          this.completeAttempt();
        }
        break;

      case 'overhead':
        // 'overhead' here means "in rack".
        if (normY > top) {
          this.phase = 'descent';
          if (normY >= BACKSWING_THRESHOLD) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        if (normY <= top) {
          this.enterCleanRack();
        } else if (normY >= BACKSWING_THRESHOLD) {
          this.completeAttempt();
        }
        break;
    }
  }

  private enterCleanRack(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  private cleanRackThreshold(): number {
    return this.cameraView === 'profile' ? CLEAN_RACK_THRESHOLD_PROFILE : CLEAN_RACK_THRESHOLD;
  }

  /**
   * Phase machine for the kettlebell strict press.
   *   rack (bottom) → drive → overhead (top) → descent → rack
   *
   * The press starts AND ends with the bell racked at the shoulder, so the
   * "bottom" zone is the rack threshold rather than the backswing one. A
   * rep is **valid** iff the wrist reached the overhead zone before
   * returning to the rack.
   */
  private updatePressPhase(normY: number): void {
    const top = this.overheadThreshold();
    const bottom = this.pressRackThreshold();
    const returnThreshold = Math.max(0.2, bottom - 0.03);
    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY <= top) {
          this.startAttempt();
          this.enterOverhead();
        } else if (normY <= bottom) {
          this.startAttempt();
          this.phase = 'drive';
        } else {
          // Wrist is below the rack zone — not yet in starting position.
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (normY <= top) {
          this.enterOverhead();
        } else if (normY >= returnThreshold) {
          // dropped back to rack without reaching overhead → failed
          this.completeAttempt();
        }
        break;

      case 'overhead':
        if (normY <= top) {
          this.accumulateOverheadHold();
        } else {
          if (this.overheadStartMs !== null) {
            this.accumulateOverheadHold();
            this.overheadStartMs = null;
          }
          if (normY >= returnThreshold) {
            // returned to rack → close the rep
            this.completeAttempt();
          } else {
            this.phase = 'descent';
          }
        }
        break;

      case 'descent':
        if (normY <= top) {
          this.enterOverhead();
        } else if (normY >= returnThreshold) {
          this.completeAttempt();
        }
        break;
    }
  }

  private pressRackThreshold(): number {
    return this.cameraView === 'profile' ? PRESS_RACK_THRESHOLD_PROFILE : PRESS_RACK_THRESHOLD;
  }

  /**
   * Phase machine for pull-ups and chin-ups (mechanically identical from
   * a pose-detection standpoint — the grip orientation is not visible).
   *
   * Signal: vertical gap between the nose and the bar (= active wrist Y).
   *   gap = noseNormY - wristNormY
   * Bottom of rep: gap >= PULLUP_BOTTOM_GAP (head well below the bar).
   * Top of rep:    gap <= PULLUP_TOP_GAP    (chin clears the bar).
   *
   * A rep is **valid** iff the chin reached the bar before returning to
   * the dead-hang position.
   */
  private updatePullupPhase(wristNormY: number, keypoints: PoseKeypoint[]): void {
    const nose = keypoints.find(k => k.name === 'nose');
    if (!nose || (nose.score ?? 0) < SCORE_THRESHOLD) return;
    const noseNormY = nose.y / this.frameHeight;
    const gap = noseNormY - wristNormY;

    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (gap <= PULLUP_TOP_GAP) {
          this.startAttempt();
          this.enterPullupTop();
        } else if (gap < PULLUP_BOTTOM_GAP) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (gap <= PULLUP_TOP_GAP) {
          this.enterPullupTop();
        } else if (gap >= PULLUP_BOTTOM_GAP) {
          // dropped back to dead hang without the chin clearing the bar
          this.completeAttempt();
        }
        break;

      case 'overhead':
        if (gap > PULLUP_TOP_GAP) {
          this.phase = 'descent';
          if (gap >= PULLUP_BOTTOM_GAP) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        if (gap <= PULLUP_TOP_GAP) {
          this.enterPullupTop();
        } else if (gap >= PULLUP_BOTTOM_GAP) {
          this.completeAttempt();
        }
        break;
    }
  }

  private enterPullupTop(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  /**
   * Phase machine for the back squat and front squat (mechanically
   * indistinguishable from pose: bar carriage isn't visible reliably).
   *
   * Signal: vertical gap between hips and knees.
   *   gap = hipNormY - kneeNormY
   * Standing → gap deeply negative (hips well above knees).
   * Depth   → gap near zero or positive (hips at parallel or below).
   *
   * A rep is **valid** iff the lifter reached parallel before standing
   * back up.
   */
  private updateSquatPhase(keypoints: PoseKeypoint[]): void {
    const gap = computeHipKneeGap(keypoints, this.frameHeight);
    if (gap === null) return;
    this.runGapPhase(gap, SQUAT_TOP_GAP, SQUAT_DEPTH_GAP);
  }

  private enterSquatBottom(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  /**
   * Phase machine for deadlifts and Romanian deadlifts. Both exercises
   * share the same rep cycle (top ↔ bottom) — only the starting position
   * differs (deadlift starts at the bottom, RDL starts at the top), which
   * doesn't affect counting since we only check that both extremes were
   * reached during a single attempt.
   *
   * Signal: active wrist normY.
   *   wrist near floor / mid-shin → bottom
   *   wrist at hip lockout        → top
   *
   * A rep is **valid** iff both extremes were hit during the attempt.
   */
  private updateLiftPhase(normY: number): void {
    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY <= LIFT_TOP_WRIST) {
          this.startAttempt();
          this.enterLiftTop();
        } else if (normY >= LIFT_BOTTOM_WRIST) {
          this.startAttempt();
          this.phase = 'drive';
        } else {
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        // Coming up from the floor (deadlift) toward lockout.
        if (normY <= LIFT_TOP_WRIST) {
          this.enterLiftTop();
        }
        break;

      case 'overhead':
        // 'overhead' here means "at lockout".
        if (normY > LIFT_TOP_WRIST) {
          this.phase = 'descent';
          if (normY >= LIFT_BOTTOM_WRIST) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        if (normY >= LIFT_BOTTOM_WRIST) {
          this.completeAttempt();
        } else if (normY <= LIFT_TOP_WRIST) {
          this.enterLiftTop();
        }
        break;
    }
  }

  private enterLiftTop(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  /**
   * Phase machine for lunges. Same hip-knee gap signal as the squat, but
   * with more permissive depth thresholds since the hips don't drop as
   * low (the back knee may reach the floor while the hips stay higher).
   */
  private updateLungePhase(keypoints: PoseKeypoint[]): void {
    const gap = computeHipKneeGap(keypoints, this.frameHeight);
    if (gap === null) return;
    this.runGapPhase(gap, LUNGE_TOP_GAP, LUNGE_DEPTH_GAP);
  }

  /**
   * Generic gap-based phase machine shared by squats and lunges.
   * Bottom = gap >= depthGap (hips dropped). Top = gap <= topGap (standing).
   */
  private runGapPhase(gap: number, topGap: number, depthGap: number): void {
    const completionTolerance = this.exerciseType === 'lunges' ? 0 : 0.02;
    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (gap >= depthGap) {
          this.startAttempt();
          this.enterSquatBottom();
        } else if (gap > topGap) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        if (gap >= depthGap) {
          this.enterSquatBottom();
        } else if (gap <= topGap + completionTolerance) {
          this.completeAttempt();
        }
        break;

      case 'overhead':
        if (gap < depthGap) {
          this.phase = 'descent';
          if (gap <= topGap + completionTolerance) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        if (gap >= depthGap) {
          this.enterSquatBottom();
        } else if (gap <= topGap) {
          this.completeAttempt();
        }
        break;
    }
  }

  /**
   * Phase machine for the pushup.
   *
   * Signal: elbow angle (in degrees) of the most-confident arm.
   *   Top    → angle >= PUSHUP_TOP_ANGLE     (arms locked out)
   *   Bottom → angle <= PUSHUP_BOTTOM_ANGLE  (chest near the floor)
   *
   * A rep is **valid** iff the lifter reached the bottom and pressed back
   * up to the top. We re-use the `reachedOverhead` flag as "reached the
   * bottom" to avoid introducing yet another state field.
   */
  private updatePushupPhase(keypoints: PoseKeypoint[]): void {
    const angle =
      computeElbowAngleDeg(keypoints, 'right_wrist', this.currentElbowAngleDeg) ??
      computeElbowAngleDeg(keypoints, 'left_wrist', this.currentElbowAngleDeg);
    if (angle === null) return;

    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        // 'backswing' here = "at the top, arms locked out"
        if (angle <= PUSHUP_BOTTOM_ANGLE) {
          this.startAttempt();
          this.enterPushupBottom();
        } else if (angle >= PUSHUP_TOP_ANGLE) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'drive';
        } else {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
        }
        break;

      case 'drive':
        // descending toward the floor
        if (angle <= PUSHUP_BOTTOM_ANGLE) {
          this.enterPushupBottom();
        } else if (angle >= PUSHUP_TOP_ANGLE) {
          this.completeAttempt();
        }
        break;

      case 'overhead':
        // 'overhead' here = "at the bottom"
        if (angle > PUSHUP_BOTTOM_ANGLE) {
          this.phase = 'descent';
          if (angle >= PUSHUP_TOP_ANGLE) {
            this.completeAttempt();
          }
        }
        break;

      case 'descent':
        // pressing back up
        if (angle >= PUSHUP_TOP_ANGLE) {
          this.completeAttempt();
        } else if (angle <= PUSHUP_BOTTOM_ANGLE) {
          this.enterPushupBottom();
        }
        break;
    }
  }

  private enterPushupBottom(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
  }

  private startAttempt(): void {
    if (!this.attemptInProgress) {
      this.attemptInProgress = true;
      this.reachedOverhead = false;
      this.overheadHeldMs = 0;
      this.overheadStartMs = null;
      this.elbowExtendedHeldMs = 0;
      this.elbowExtendedStartMs = null;
      this.halfSnatchRepMachine.startAttempt();
    }
  }

  private enterOverhead(): void {
    this.phase = 'overhead';
    this.reachedOverhead = true;
    this.overheadStartMs = Date.now();
  }

  private accumulateOverheadHold(): void {
    if (this.overheadStartMs !== null) {
      const now = Date.now();
      this.overheadHeldMs += now - this.overheadStartMs;
      this.overheadStartMs = now;
    }
  }

  /**
   * Accumulates the time during the current attempt for which the elbow has
   * been extended at or above `elbowAngleMin`. Frozen as soon as the angle
   * dips below the threshold or the attempt ends.
   */
  private updateElbowExtensionHold(): void {
    if (!this.attemptInProgress) {
      this.elbowExtendedStartMs = null;
      return;
    }
    const angle = this.currentElbowAngleDeg;
    const now = Date.now();
    const extended = angle !== null && angle >= this.elbowAngleMin;
    const shouldTrackHold = this.exerciseType === 'half-snatch' ? this.phase === 'overhead' : true;
    if (shouldTrackHold && extended) {
      if (this.elbowExtendedStartMs === null) {
        this.elbowExtendedStartMs = now;
      } else {
        this.elbowExtendedHeldMs += now - this.elbowExtendedStartMs;
        this.elbowExtendedStartMs = now;
      }
    } else if (this.elbowExtendedStartMs !== null) {
      this.elbowExtendedHeldMs += now - this.elbowExtendedStartMs;
      this.elbowExtendedStartMs = null;
    }
  }


  private completeAttempt(): void {
    if (this.overheadStartMs !== null) {
      this.accumulateOverheadHold();
    }
    if (this.elbowExtendedStartMs !== null) {
      this.elbowExtendedHeldMs += Date.now() - this.elbowExtendedStartMs;
      this.elbowExtendedStartMs = null;
    }
    if (this.attemptInProgress) {
      const armExtendedAtEnd =
        this.currentElbowAngleDeg !== null && this.currentElbowAngleDeg >= this.elbowAngleMin;
      // In profile (sagittal) view, elbow-angle measurements are unreliable
      // because the upper arm foreshortens toward the camera. We fall back
      // to the simpler "reached overhead and came back down" rule.
      const requireHold = this.requireElbowHold && this.cameraView !== 'profile';
      const halfSnatchHoldMs = Math.min(this.elbowHoldMs, 400);
      const halfSnatchValid = requireHold
        ? this.reachedOverhead && this.elbowExtendedHeldMs >= halfSnatchHoldMs
        : this.cameraView === 'profile'
          ? this.reachedOverhead
          : this.reachedOverhead && armExtendedAtEnd;
      const valid =
        this.exerciseType === 'swing'
          ? this.reachedOverhead && this.armTouchedTorso
          : this.exerciseType === 'kb-clean' ||
              this.exerciseType === 'kb-press' ||
              this.exerciseType === 'pull-up' ||
              this.exerciseType === 'chin-up' ||
              this.exerciseType === 'back-squat' ||
              this.exerciseType === 'front-squat' ||
              this.exerciseType === 'deadlift' ||
              this.exerciseType === 'rdl' ||
              this.exerciseType === 'pushup' ||
              this.exerciseType === 'lunges'
            ? this.reachedOverhead
            : halfSnatchValid;
      if (valid) {
        this.repCount++;
      } else {
        this.failedCount++;
      }
    }
    this.attemptInProgress = false;
    this.reachedOverhead = false;
    this.overheadHeldMs = 0;
    this.overheadStartMs = null;
    this.elbowExtendedHeldMs = 0;
    this.elbowExtendedStartMs = null;
    this.armTouchedTorso = false;
    this.phase = 'backswing';
  }

  get count(): number { return this.repCount; }
  get failed(): number { return this.failedCount; }
  get currentPhase(): RepPhase { return this.phase; }
  get currentSide(): ActiveSide { return this.side; }
  /** Last detected working wrist side from pose keypoints (useful when side === 'auto'). */
  getDetectedSide(): 'left' | 'right' | null {
    const name = this.lockedWristName ?? this.lastWristName;
    if (name === 'left_wrist') return 'left';
    if (name === 'right_wrist') return 'right';
    return null;
  }
  /** Cumulative overhead-hold time for the in-progress attempt, including the live segment. */
  getOverheadHeldMs(): number {
    if (this.overheadStartMs !== null) {
      return this.overheadHeldMs + (Date.now() - this.overheadStartMs);
    }
    return this.overheadHeldMs;
  }
  isAttemptInProgress(): boolean { return this.attemptInProgress; }
}
