import { CameraView } from './shared-core.models';
import { BACKSWING_THRESHOLD, RepPhase } from './rep-phase';

// A single noisy/occluded pose frame can transiently read the wrist as
// having returned to the bottom; require this to hold for a short window
// before treating the attempt as truly reset.
const BOTTOM_CONFIRM_MS = 200;

export interface HalfSnatchPhaseFrame {
  phase: RepPhase;
  attemptInProgress: boolean;
  normY: number;
  elbowAngleDeg: number | null;
  elbowAngleMin: number;
  cameraView: CameraView;
  overheadThreshold: number;
}

export interface HalfSnatchHoldFrame {
  phase: RepPhase;
  attemptInProgress: boolean;
  reachedOverhead: boolean;
  requireElbowHold: boolean;
  cameraView: CameraView;
  elbowExtendedHeldMs: number;
  elbowHoldMs: number;
}

export interface HalfSnatchPhaseUpdate {
  phase?: RepPhase;
  startAttempt?: boolean;
  enterOverhead?: boolean;
  completeAttempt?: boolean;
}

export class HalfSnatchRepMachine {
  private lastLockoutTimestampMs: number | null = null;
  private awaitingBottomReset = false;
  private bottomConfirmSinceMs: number | null = null;

  reset(): void {
    this.lastLockoutTimestampMs = null;
    this.awaitingBottomReset = false;
    this.bottomConfirmSinceMs = null;
  }

  startAttempt(): void {
    this.lastLockoutTimestampMs = null;
    this.awaitingBottomReset = false;
    this.bottomConfirmSinceMs = null;
  }

  updatePhase(frame: HalfSnatchPhaseFrame): HalfSnatchPhaseUpdate {
    const bottomThreshold = this.bottomThreshold(frame.cameraView);
    const elbowExtended = frame.elbowAngleDeg !== null && frame.elbowAngleDeg >= frame.elbowAngleMin;
    const lockoutCandidate =
      frame.normY <= frame.overheadThreshold && (frame.cameraView === 'profile' || elbowExtended);

    if (this.awaitingBottomReset) {
      if (frame.normY >= bottomThreshold) {
        // Require the bottom reading to hold for a short window so a single
        // noisy/occluded frame can't prematurely clear the reset gate and let
        // the same continuous overhead hold be counted a second time.
        if (this.bottomConfirmSinceMs === null) {
          this.bottomConfirmSinceMs = Date.now();
        } else if (Date.now() - this.bottomConfirmSinceMs >= BOTTOM_CONFIRM_MS) {
          this.awaitingBottomReset = false;
          this.bottomConfirmSinceMs = null;
          return { phase: 'backswing' };
        }
      } else {
        this.bottomConfirmSinceMs = null;
      }

      return { phase: frame.normY <= frame.overheadThreshold ? 'overhead' : 'descent' };
    }

    switch (frame.phase) {
      case 'waiting':
      case 'backswing':
        return {
          startAttempt: !frame.attemptInProgress,
          phase: frame.normY <= BACKSWING_THRESHOLD && frame.normY < bottomThreshold ? 'drive' : 'backswing',
        };

      case 'drive':
        if (lockoutCandidate && this.shouldAcceptLockoutTransition()) {
          return { enterOverhead: true };
        }
        if (frame.normY >= bottomThreshold) {
          return { completeAttempt: true };
        }
        return {};

      case 'overhead':
        return frame.normY > frame.overheadThreshold ? { phase: 'descent' } : {};

      case 'descent':
        if (frame.normY >= bottomThreshold) {
          return { completeAttempt: true };
        }
        if (lockoutCandidate && this.shouldAcceptLockoutTransition()) {
          return { enterOverhead: true };
        }
        return {};
    }
  }

  shouldCompleteOverheadHold(frame: HalfSnatchHoldFrame): boolean {
    if (
      frame.phase !== 'overhead' ||
      !frame.attemptInProgress ||
      !frame.reachedOverhead ||
      !frame.requireElbowHold ||
      frame.cameraView === 'profile' ||
      frame.elbowExtendedHeldMs < frame.elbowHoldMs
    ) {
      return false;
    }

    this.awaitingBottomReset = true;
    return true;
  }

  private bottomThreshold(cameraView: CameraView): number {
    return Math.max(BACKSWING_THRESHOLD, cameraView === 'profile' ? 0.72 : 0.68);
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
}