import { Injectable } from '@angular/core';
import { ActiveSide } from '../../../shared/domain/active-side';
import { CameraView, DEFAULT_CAMERA_VIEW } from '../../../shared/domain/camera-view';
import { ExerciseType } from '../../../shared/domain/exercise-type';
import { PoseKeypoint } from './keypoint';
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
  SWING_TORSO_CONTACT_RATIO,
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
@Injectable({ providedIn: 'root' })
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
  private wristNormYHistory: number[] = [];
  private lastLockoutTimestampMs: number | null = null;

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
    this.wristNormYHistory = [];
    this.lastLockoutTimestampMs = null;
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
    const wrist = this.activeWrist(keypoints);
    if (!wrist) return { count: this.repCount, failed: this.failedCount, phase: this.phase };
    this.lastWristName = wrist.name ?? this.lastWristName;

    this.updateSternum(keypoints);
    const normY = wrist.y / this.frameHeight;
    const elbowAngleDeg = this.computeElbowAngleDeg(keypoints, wrist.name ?? null);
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
      this.updateHalfSnatchPhase(normY, elbowAngleDeg);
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
    return { count: this.repCount, failed: this.failedCount, phase: this.phase };
  }

  /** Angle (in degrees) at the elbow joint of the active arm, computed from the latest frame. */
  getElbowAngleDeg(): number | null {
    return this.currentElbowAngleDeg;
  }

  private computeElbowAngleDeg(keypoints: PoseKeypoint[], wristName: string | null): number | null {
    const side: 'left' | 'right' | null =
      wristName === 'left_wrist' ? 'left' :
      wristName === 'right_wrist' ? 'right' :
      null;
    if (!side) return this.currentElbowAngleDeg;
    const shoulder = keypoints.find(k => k.name === `${side}_shoulder`);
    const elbow = keypoints.find(k => k.name === `${side}_elbow`);
    const wrist = keypoints.find(k => k.name === `${side}_wrist`);
    if (!shoulder || !elbow || !wrist) return this.currentElbowAngleDeg;
    if ((shoulder.score ?? 0) < SCORE_THRESHOLD) return this.currentElbowAngleDeg;
    if ((elbow.score ?? 0) < SCORE_THRESHOLD) return this.currentElbowAngleDeg;
    if ((wrist.score ?? 0) < SCORE_THRESHOLD) return this.currentElbowAngleDeg;
    const v1x = shoulder.x - elbow.x;
    const v1y = shoulder.y - elbow.y;
    const v2x = wrist.x - elbow.x;
    const v2y = wrist.y - elbow.y;
    const m1 = Math.hypot(v1x, v1y);
    const m2 = Math.hypot(v2x, v2y);
    if (m1 === 0 || m2 === 0) return this.currentElbowAngleDeg;
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
    return (Math.acos(cos) * 180) / Math.PI;
  }

  activeWristName(side: ActiveSide): string[] {
    if (side === 'left') return ['left_wrist'];
    if (side === 'right') return ['right_wrist'];
    return ['left_wrist', 'right_wrist'];
  }

  private updateSternum(keypoints: PoseKeypoint[]): void {
    const ls = keypoints.find(k => k.name === 'left_shoulder');
    const rs = keypoints.find(k => k.name === 'right_shoulder');
    const nose = keypoints.find(k => k.name === 'nose');
    const lsOk = ls && (ls.score ?? 0) >= SCORE_THRESHOLD;
    const rsOk = rs && (rs.score ?? 0) >= SCORE_THRESHOLD;
    if (lsOk && rsOk) {
      const shoulderY = ((ls!.y + rs!.y) / 2) / this.frameHeight;
      this.sternumNormY = shoulderY;
      if (nose && (nose.score ?? 0) >= SCORE_THRESHOLD) {
        const noseY = nose.y / this.frameHeight;
        // chin sits roughly 60% of the way from the nose down to the shoulder line
        this.chinNormY = noseY + (shoulderY - noseY) * 0.6;
      } else {
        this.chinNormY = Math.max(0, shoulderY - 0.05);
      }
    }
  }

  private activeWrist(keypoints: PoseKeypoint[]): PoseKeypoint | null {
    const lw = keypoints.find(k => k.name === 'left_wrist');
    const rw = keypoints.find(k => k.name === 'right_wrist');
    if (this.attemptInProgress && this.lockedWristName) {
      const locked = keypoints.find(k => k.name === this.lockedWristName);
      if (locked && (locked.score ?? 0) >= SCORE_THRESHOLD) return locked;
    }
    const candidates: PoseKeypoint[] = [];
    if ((this.side === 'left' || this.side === 'auto') && lw && (lw.score ?? 0) >= SCORE_THRESHOLD) candidates.push(lw);
    if ((this.side === 'right' || this.side === 'auto') && rw && (rw.score ?? 0) >= SCORE_THRESHOLD) candidates.push(rw);
    if (candidates.length === 0) return null;
    return candidates.reduce((best, c) => (c.y < best.y ? c : best));
  }

  private smoothNormY(normY: number): number {
    this.wristNormYHistory.push(normY);
    if (this.wristNormYHistory.length > 5) {
      this.wristNormYHistory.shift();
    }
    const sum = this.wristNormYHistory.reduce((total, value) => total + value, 0);
    return sum / this.wristNormYHistory.length;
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

  private updateHalfSnatchPhase(normY: number, elbowAngleDeg: number | null): void {
    const bottomThreshold = this.halfSnatchBottomThreshold();
    const overheadThreshold = this.overheadThreshold();
    const elbowExtended = elbowAngleDeg !== null && elbowAngleDeg >= this.elbowAngleMin;
    const lockoutCandidate =
      normY <= overheadThreshold && (this.cameraView === 'profile' || elbowExtended);

    switch (this.phase) {
      case 'waiting':
      case 'backswing':
        if (normY >= bottomThreshold) {
          if (!this.attemptInProgress) {
            this.startAttempt();
          }
          this.phase = 'backswing';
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
        if (lockoutCandidate && this.shouldAcceptLockoutTransition()) {
          this.enterOverhead();
        } else if (normY >= bottomThreshold) {
          this.completeAttempt();
        }
        break;

      case 'overhead':
        if (normY > overheadThreshold) {
          this.phase = 'descent';
        }
        break;

      case 'descent':
        if (normY >= bottomThreshold) {
          this.completeAttempt();
        } else if (lockoutCandidate && this.shouldAcceptLockoutTransition()) {
          this.enterOverhead();
        }
        break;
    }
  }

  private halfSnatchBottomThreshold(): number {
    return Math.max(BACKSWING_THRESHOLD, this.cameraView === 'profile' ? 0.72 : 0.68);
  }

  private shouldAcceptLockoutTransition(): boolean {
    const now = Date.now();
    if (this.lastLockoutTimestampMs === null) {
      this.lastLockoutTimestampMs = now;
      return true;
    }
    if (now - this.lastLockoutTimestampMs < 400) {
      return false;
    }
    this.lastLockoutTimestampMs = now;
    return true;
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
    if (this.attemptInProgress && this.isWristTouchingTorso(wrist, keypoints)) {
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
    const gap = this.computeHipKneeGap(keypoints);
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
    const gap = this.computeHipKneeGap(keypoints);
    if (gap === null) return;
    this.runGapPhase(gap, LUNGE_TOP_GAP, LUNGE_DEPTH_GAP);
  }

  private computeHipKneeGap(keypoints: PoseKeypoint[]): number | null {
    const lh = keypoints.find(k => k.name === 'left_hip');
    const rh = keypoints.find(k => k.name === 'right_hip');
    const lk = keypoints.find(k => k.name === 'left_knee');
    const rk = keypoints.find(k => k.name === 'right_knee');
    const hips = [lh, rh].filter(k => k && (k.score ?? 0) >= SCORE_THRESHOLD) as PoseKeypoint[];
    const knees = [lk, rk].filter(k => k && (k.score ?? 0) >= SCORE_THRESHOLD) as PoseKeypoint[];
    if (hips.length === 0 || knees.length === 0) return null;
    const hipY = hips.reduce((s, k) => s + k.y, 0) / hips.length / this.frameHeight;
    const kneeY = knees.reduce((s, k) => s + k.y, 0) / knees.length / this.frameHeight;
    return hipY - kneeY;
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
      this.computeElbowAngleDeg(keypoints, 'right_wrist') ??
      this.computeElbowAngleDeg(keypoints, 'left_wrist');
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

  /**
   * Returns true when the active wrist sits within the torso "envelope" — i.e.
   * it is vertically between the shoulder and hip lines, and horizontally
   * within `SWING_TORSO_CONTACT_RATIO * shoulderSeparation` of the body
   * midline. Falls back to a fixed band when shoulders/hips aren't visible.
   */
  private isWristTouchingTorso(wrist: PoseKeypoint, keypoints: PoseKeypoint[]): boolean {
    const ls = keypoints.find(k => k.name === 'left_shoulder');
    const rs = keypoints.find(k => k.name === 'right_shoulder');
    const lh = keypoints.find(k => k.name === 'left_hip');
    const rh = keypoints.find(k => k.name === 'right_hip');
    const lsOk = ls && (ls.score ?? 0) >= SCORE_THRESHOLD;
    const rsOk = rs && (rs.score ?? 0) >= SCORE_THRESHOLD;
    if (!lsOk || !rsOk) return false;
    const shoulderMidX = (ls!.x + rs!.x) / 2;
    const shoulderMidY = (ls!.y + rs!.y) / 2;
    const shoulderSep = Math.abs(ls!.x - rs!.x);
    if (shoulderSep <= 0) return false;

    const lhOk = lh && (lh.score ?? 0) >= SCORE_THRESHOLD;
    const rhOk = rh && (rh.score ?? 0) >= SCORE_THRESHOLD;
    const hipY = lhOk && rhOk ? (lh!.y + rh!.y) / 2 : shoulderMidY + shoulderSep;

    // Vertical band: between the shoulder line and slightly past the hip line.
    if (wrist.y < shoulderMidY - shoulderSep * 0.1) return false;
    if (wrist.y > hipY + shoulderSep * 0.2) return false;

    const horizontalDist = Math.abs(wrist.x - shoulderMidX);
    return horizontalDist <= shoulderSep * SWING_TORSO_CONTACT_RATIO;
  }

  private startAttempt(): void {
    if (!this.attemptInProgress) {
      this.attemptInProgress = true;
      this.reachedOverhead = false;
      this.overheadHeldMs = 0;
      this.overheadStartMs = null;
      this.elbowExtendedHeldMs = 0;
      this.elbowExtendedStartMs = null;
      this.lastLockoutTimestampMs = null;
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
    this.lastLockoutTimestampMs = null;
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
