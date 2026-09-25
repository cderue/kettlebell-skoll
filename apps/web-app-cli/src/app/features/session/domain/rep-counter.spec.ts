import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PoseKeypoint } from '../../../../../../../libs/shared-core/src/lib/keypoint';
import { RepCounter } from '../../../../../../../libs/shared-core/src/lib/rep-counter';
import { SCORE_THRESHOLD } from '../../../../../../../libs/shared-core/src/lib/rep-phase';

const FH = 480;

/**
 * Build a swing-friendly pose: both shoulders + both hips + the active arm's
 * elbow & wrist. The torso midline sits at x=400; shoulder separation is 200px
 * (left at 300, right at 500).
 */
function swingPose(side: 'left' | 'right', wristX: number, wristY: number): PoseKeypoint[] {
  const other = side === 'left' ? 'right' : 'left';
  return [
    { name: `${side}_shoulder`, x: side === 'left' ? 300 : 500, y: 100, score: 0.9 },
    { name: `${other}_shoulder`, x: other === 'left' ? 300 : 500, y: 100, score: 0.9 },
    { name: `${side}_hip`, x: side === 'left' ? 320 : 480, y: 280, score: 0.9 },
    { name: `${other}_hip`, x: other === 'left' ? 320 : 480, y: 280, score: 0.9 },
    { name: `${side}_elbow`, x: wristX, y: Math.max(150, wristY - 60), score: 0.9 },
    { name: `${side}_wrist`, x: wristX, y: wristY, score: 0.9 },
  ];
}

function feedSwingFrames(rc: RepCounter, frames: Array<{ x: number; y: number }>, side: 'left' | 'right' = 'right') {
  for (const f of frames) {
    rc.processKeypoints(swingPose(side, f.x, f.y));
  }
}

function kp(name: string, x: number, y: number): PoseKeypoint {
  return { name, x, y, score: SCORE_THRESHOLD + 0.1 };
}

/** Build a minimal pose with shoulders + the active arm's elbow & wrist. */
function poseWithArm(side: 'left' | 'right', shoulder: [number, number], elbow: [number, number], wrist: [number, number]): PoseKeypoint[] {
  const other = side === 'left' ? 'right' : 'left';
  return [
    kp(`${side}_shoulder`, shoulder[0], shoulder[1]),
    kp(`${other}_shoulder`, 100, shoulder[1]),
    kp(`${side}_elbow`, elbow[0], elbow[1]),
    kp(`${side}_wrist`, wrist[0], wrist[1]),
  ];
}

describe('RepCounter.getElbowAngleDeg', () => {
  it('returns null before any keypoints are processed', () => {
    const rc = new RepCounter();
    expect(rc.getElbowAngleDeg()).toBeNull();
  });

  it('reports ~180° for a fully extended arm (shoulder, elbow, wrist collinear)', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(480);
    // Arm extended straight down: shoulder at y=100, elbow at y=200, wrist at y=300, all same x.
    rc.processKeypoints(poseWithArm('right', [400, 100], [400, 200], [400, 300]));
    const angle = rc.getElbowAngleDeg();
    expect(angle).not.toBeNull();
    expect(angle!).toBeGreaterThanOrEqual(179);
    expect(angle!).toBeLessThanOrEqual(180.0001);
  });

  it('reports ~90° for an arm bent at a right angle', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(480);
    // Shoulder above elbow, wrist to the right of elbow → 90°.
    rc.processKeypoints(poseWithArm('right', [400, 100], [400, 200], [500, 200]));
    const angle = rc.getElbowAngleDeg();
    expect(angle).not.toBeNull();
    expect(angle!).toBeGreaterThan(89);
    expect(angle!).toBeLessThan(91);
  });

  it('uses the locked wrist side once an attempt is in progress', () => {
    const rc = new RepCounter();
    rc.setSide('auto');
    rc.setFrameHeight(480);
    // Right wrist drives the rep (lifted higher); right arm bent at 90°.
    rc.processKeypoints([
      kp('left_shoulder', 100, 100),
      kp('right_shoulder', 400, 100),
      kp('right_elbow', 400, 200),
      kp('right_wrist', 500, 200),
      kp('left_elbow', 100, 200),
      kp('left_wrist', 100, 300),
    ]);
    const angle = rc.getElbowAngleDeg();
    expect(angle).not.toBeNull();
    expect(angle!).toBeGreaterThan(89);
    expect(angle!).toBeLessThan(91);
  });
});

describe('RepCounter swing mode', () => {
  it('counts a valid swing rep when the wrist brushes the torso during descent', () => {
    const rc = new RepCounter();
    rc.setExerciseType('swing');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    // bottom of swing → top of swing → descent through torso → bottom again
    feedSwingFrames(rc, [
      { x: 700, y: 360 }, // backswing (low, away from torso)
      { x: 600, y: 280 }, // drive
      { x: 500, y: 180 }, // climbing
      { x: 450, y: 140 }, // top of swing (~shoulder line)
      { x: 430, y: 170 }, // descent — wrist near torso midline (x=400)
      { x: 410, y: 220 }, // descent passing through torso (contact)
      { x: 410, y: 270 }, // still close to torso midline
      { x: 500, y: 330 }, // hiking back behind body
      { x: 700, y: 360 }, // backswing again — completes the rep
    ]);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a swing rep as failed when the wrist drops away from the torso', () => {
    const rc = new RepCounter();
    rc.setExerciseType('swing');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    feedSwingFrames(rc, [
      { x: 700, y: 360 },
      { x: 650, y: 250 },
      { x: 600, y: 180 },
      { x: 600, y: 140 }, // top of swing, but well off the torso midline
      { x: 650, y: 200 }, // dropping straight down, away from torso
      { x: 700, y: 280 },
      { x: 720, y: 350 }, // back to bottom without ever passing near body
    ]);

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('does not require an elbow-hold for swing reps', () => {
    const rc = new RepCounter();
    rc.setExerciseType('swing');
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(5000); // would block half-snatch reps

    feedSwingFrames(rc, [
      { x: 700, y: 360 },
      { x: 500, y: 180 },
      { x: 430, y: 150 },
      { x: 410, y: 220 },
      { x: 410, y: 270 },
      { x: 700, y: 360 },
    ]);

    expect(rc.count).toBe(1);
  });
});

/**
 * Build a half-snatch friendly pose with a FIXED shoulder position (so the
 * sternum/chin reference stays inside the frame across all wrist heights).
 * The active arm is fully extended: shoulder, elbow and wrist share the
 * same X, with the elbow at the midpoint → elbow angle ≈ 180°.
 */
function extendedArmPose(side: 'left' | 'right', wristY: number): PoseKeypoint[] {
  const other = side === 'left' ? 'right' : 'left';
  const x = side === 'left' ? 300 : 500;
  const shoulderY = 240;
  const elbowY = (shoulderY + wristY) / 2;
  return [
    kp(`${side}_shoulder`, x, shoulderY),
    kp(`${other}_shoulder`, other === 'left' ? 300 : 500, shoulderY),
    kp(`${side}_elbow`, x, elbowY),
    kp(`${side}_wrist`, x, wristY),
    kp('nose', 400, shoulderY - 80),
  ];
}

/**
 * Same as `extendedArmPose` but with the wrist offset horizontally so the
 * elbow ends up bent (~90°).
 */
function bentArmPose(side: 'left' | 'right', wristY: number): PoseKeypoint[] {
  const other = side === 'left' ? 'right' : 'left';
  const x = side === 'left' ? 300 : 500;
  const shoulderY = 240;
  const elbowY = (shoulderY + wristY) / 2;
  const offset = Math.abs(shoulderY - wristY) / 2;
  return [
    kp(`${side}_shoulder`, x, shoulderY),
    kp(`${other}_shoulder`, other === 'left' ? 300 : 500, shoulderY),
    kp(`${side}_elbow`, x, elbowY),
    kp(`${side}_wrist`, x + offset, wristY),
    kp('nose', 400, shoulderY - 80),
  ];
}

describe('RepCounter half-snatch validity (arm-extended hold)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function feed(rc: RepCounter, pose: PoseKeypoint[], advanceMs: number) {
    rc.processKeypoints(pose);
    vi.advanceTimersByTime(advanceMs);
  }

  it('waits until the wrist returns to the bottom before closing a half-snatch rep', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, extendedArmPose('right', 380), 50); // bottom
    feed(rc, extendedArmPose('right', 240), 50); // pull
    feed(rc, extendedArmPose('right', 100), 0);  // lockout
    feed(rc, extendedArmPose('right', 100), 400); // hold lockout long enough
    feed(rc, extendedArmPose('right', 240), 50); // partial descent: should not close yet

    expect(rc.isAttemptInProgress()).toBe(true);

    feed(rc, extendedArmPose('right', 380), 0); // back to bottom — closes the rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('counts a valid rep when the arm stays extended overhead for >= elbowHoldMs', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    // Backswing
    feed(rc, extendedArmPose('right', 380), 50); // wristY/FH ≈ 0.79 → backswing
    // Drive
    feed(rc, extendedArmPose('right', 240), 50); // ≈ 0.50 → drive
    // Reach overhead, arm extended
    feed(rc, extendedArmPose('right', 100), 0);  // ≈ 0.21 → overhead
    // Hold overhead with arm fully extended for 1100ms (across several frames)
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    // Descend
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 380), 0); // back to backswing — closes the rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('counts a valid rep when the arm stays locked overhead long enough and never descends', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, extendedArmPose('right', 380), 50);
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 100), 0);

    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 0);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
    expect(rc.isAttemptInProgress()).toBe(false);
  });

  it('does not count extra reps from small overhead movement after lockout is counted', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, extendedArmPose('right', 380), 50);
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 100), 0);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 105), 400);
    feed(rc, extendedArmPose('right', 95), 400);
    feed(rc, extendedArmPose('right', 100), 0);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);

    feed(rc, extendedArmPose('right', 115), 500);
    feed(rc, extendedArmPose('right', 95), 500);
    feed(rc, extendedArmPose('right', 110), 500);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);

    feed(rc, extendedArmPose('right', 380), 0);
    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
    expect(rc.isAttemptInProgress()).toBe(false);
  });

  it('does not double-count a single continuous overhead hold when a single noisy frame briefly misreads the wrist as back at the bottom', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, extendedArmPose('right', 380), 50);
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 100), 0);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 0); // hold completes → count = 1

    expect(rc.count).toBe(1);

    // A single occluded/noisy frame momentarily reads the wrist near the
    // bottom zone (e.g. tracking glitch), then immediately back overhead.
    feed(rc, extendedArmPose('right', 330), 0);
    feed(rc, extendedArmPose('right', 100), 0);

    // The lifter never actually moved — arm stays locked overhead for
    // another full hold window. This must NOT count a second rep.
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 400);
    feed(rc, extendedArmPose('right', 100), 0);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);

    // Genuinely returning to the bottom afterwards still closes cleanly.
    feed(rc, extendedArmPose('right', 380), 0);
    expect(rc.isAttemptInProgress()).toBe(false);
  });

  it('marks the rep as failed when the wrist reaches overhead but the arm stays bent', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, bentArmPose('right', 380), 50);
    feed(rc, bentArmPose('right', 240), 50);
    feed(rc, bentArmPose('right', 100), 0);
    // Hold the wrist overhead for >1s but with the elbow bent the entire time.
    feed(rc, bentArmPose('right', 100), 400);
    feed(rc, bentArmPose('right', 100), 400);
    feed(rc, bentArmPose('right', 100), 400);
    feed(rc, bentArmPose('right', 240), 50);
    feed(rc, bentArmPose('right', 380), 0);

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('marks the rep as failed when the arm is only briefly extended (< elbowHoldMs)', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);

    feed(rc, extendedArmPose('right', 380), 50);
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 100), 0);
    // Only ~300ms of extended hold — well below the 1000ms requirement.
    feed(rc, extendedArmPose('right', 100), 300);
    feed(rc, extendedArmPose('right', 240), 50);
    feed(rc, extendedArmPose('right', 380), 0);

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });
});

describe('RepCounter half-snatch validity (no-hold mode, e.g. Games)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function feed(rc: RepCounter, pose: PoseKeypoint[], advanceMs: number) {
    rc.processKeypoints(pose);
    vi.advanceTimersByTime(advanceMs);
  }

  it('counts a fast rep as valid when the arm is extended at the moment of descent (no hold required)', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setRequireElbowHold(false);

    // Backswing → drive → overhead → immediate descent (no 1s hold).
    feed(rc, extendedArmPose('right', 380), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 100), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 380), 0);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a rep as failed in no-hold mode when the arm is bent at descent', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setRequireElbowHold(false);

    feed(rc, bentArmPose('right', 380), 30);
    feed(rc, bentArmPose('right', 240), 30);
    feed(rc, bentArmPose('right', 100), 30);
    feed(rc, bentArmPose('right', 240), 30);
    feed(rc, bentArmPose('right', 380), 0);

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });
});

describe('RepCounter half-snatch profile-view mode', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function feed(rc: RepCounter, pose: PoseKeypoint[], advanceMs: number) {
    rc.processKeypoints(pose);
    vi.advanceTimersByTime(advanceMs);
  }

  it('counts a fast rep as valid in profile view even with a bent-looking arm (perspective foreshortening)', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setElbowHoldMs(1000);
    rc.setElbowAngleMin(165);
    rc.setCameraView('profile');

    // No long overhead hold; elbow looks bent because arm is foreshortened.
    feed(rc, bentArmPose('right', 380), 30);
    feed(rc, bentArmPose('right', 240), 30);
    feed(rc, bentArmPose('right', 100), 30);
    feed(rc, bentArmPose('right', 240), 30);
    feed(rc, bentArmPose('right', 380), 0);

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('still requires the wrist to reach the (relaxed) overhead zone in profile view', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setCameraView('profile');

    // Wrist tops out around y=180 → normY ~0.375 → above OVERHEAD_THRESHOLD_PROFILE (0.32),
    // so it never reaches overhead and the attempt fails.
    feed(rc, extendedArmPose('right', 380), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 180), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 380), 0);

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('resets counters when toggling camera view mid-session', () => {
    const rc = new RepCounter();
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setRequireElbowHold(false);

    feed(rc, extendedArmPose('right', 380), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 100), 30);
    feed(rc, extendedArmPose('right', 240), 30);
    feed(rc, extendedArmPose('right', 380), 0);
    expect(rc.count).toBe(1);

    rc.setCameraView('profile');
    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(0);
  });
});

describe('RepCounter kb-clean mode', () => {
  it('counts a valid clean rep when the wrist reaches the rack zone and returns', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-clean');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    // bottom → drive → rack (~y=200, normY≈0.42 < 0.45) → descent → bottom
    rc.processKeypoints(extendedArmPose('right', 380)); // backswing
    rc.processKeypoints(extendedArmPose('right', 280)); // drive
    rc.processKeypoints(extendedArmPose('right', 200)); // rack
    rc.processKeypoints(extendedArmPose('right', 280)); // descent
    rc.processKeypoints(extendedArmPose('right', 380)); // back to bottom — completes rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a clean as failed when the wrist never reaches the rack zone', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-clean');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    rc.processKeypoints(extendedArmPose('right', 380));
    rc.processKeypoints(extendedArmPose('right', 280));
    rc.processKeypoints(extendedArmPose('right', 250)); // ~0.52 → still above rack
    rc.processKeypoints(extendedArmPose('right', 380));

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('honors the relaxed rack threshold in profile view', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-clean');
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setCameraView('profile');

    // wrist tops out at y≈225 (normY≈0.469) → above front rack (0.45) but
    // below the profile rack (0.48), so it should still count.
    rc.processKeypoints(extendedArmPose('right', 380));
    rc.processKeypoints(extendedArmPose('right', 300));
    rc.processKeypoints(extendedArmPose('right', 225));
    rc.processKeypoints(extendedArmPose('right', 300));
    rc.processKeypoints(extendedArmPose('right', 380));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });
});

describe('RepCounter kb-press mode', () => {
  it('counts a valid press when the wrist goes from rack to overhead and back to rack', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-press');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    // rack (y=200, normY≈0.42) → overhead (y=100, normY≈0.21) → back to rack
    rc.processKeypoints(extendedArmPose('right', 200)); // rack — starts attempt
    rc.processKeypoints(extendedArmPose('right', 150)); // pressing
    rc.processKeypoints(extendedArmPose('right', 100)); // overhead
    rc.processKeypoints(extendedArmPose('right', 150)); // descent
    rc.processKeypoints(extendedArmPose('right', 210)); // back to rack — completes rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a press as failed when the wrist never reaches overhead', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-press');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    rc.processKeypoints(extendedArmPose('right', 200));
    rc.processKeypoints(extendedArmPose('right', 170)); // partial press
    rc.processKeypoints(extendedArmPose('right', 210)); // back to rack without hitting overhead

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('counts a press in profile view with a slightly lower lockout', () => {
    const rc = new RepCounter();
    rc.setExerciseType('kb-press');
    rc.setSide('right');
    rc.setFrameHeight(FH);
    rc.setCameraView('profile');

    // wrist tops out at y≈145 (normY≈0.302) → above front overhead (0.28)
    // but within the relaxed profile zone (0.32).
    rc.processKeypoints(extendedArmPose('right', 200));
    rc.processKeypoints(extendedArmPose('right', 170));
    rc.processKeypoints(extendedArmPose('right', 145));
    rc.processKeypoints(extendedArmPose('right', 170));
    rc.processKeypoints(extendedArmPose('right', 210));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });
});

describe('RepCounter pull-up / chin-up modes', () => {
  function pullupPose(noseY: number, wristY = 80): PoseKeypoint[] {
    return [
      kp('left_shoulder', 300, 240),
      kp('right_shoulder', 500, 240),
      kp('left_elbow', 300, 160),
      kp('right_elbow', 500, 160),
      kp('left_wrist', 300, wristY),
      kp('right_wrist', 500, wristY),
      kp('nose', 400, noseY),
    ];
  }

  it('counts a valid pull-up when the chin clears the bar and the lifter returns to a dead hang', () => {
    const rc = new RepCounter();
    rc.setExerciseType('pull-up');
    rc.setFrameHeight(FH);

    rc.processKeypoints(pullupPose(200)); // dead hang (gap=0.25) → bottom
    rc.processKeypoints(pullupPose(140)); // pulling (gap=0.125) → drive
    rc.processKeypoints(pullupPose(70));  // chin above bar (gap=-0.02) → top
    rc.processKeypoints(pullupPose(140)); // descending
    rc.processKeypoints(pullupPose(200)); // back to dead hang → completes rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a pull-up as failed when the chin never clears the bar', () => {
    const rc = new RepCounter();
    rc.setExerciseType('pull-up');
    rc.setFrameHeight(FH);

    rc.processKeypoints(pullupPose(200));
    rc.processKeypoints(pullupPose(120)); // partial pull, gap=0.083 → still in drive
    rc.processKeypoints(pullupPose(200)); // back to dead hang without topping → failed

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });

  it('counts chin-ups with the same mechanics as pull-ups', () => {
    const rc = new RepCounter();
    rc.setExerciseType('chin-up');
    rc.setFrameHeight(FH);

    rc.processKeypoints(pullupPose(200));
    rc.processKeypoints(pullupPose(140));
    rc.processKeypoints(pullupPose(70));
    rc.processKeypoints(pullupPose(140));
    rc.processKeypoints(pullupPose(200));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('works in profile view (same gap-based threshold)', () => {
    const rc = new RepCounter();
    rc.setExerciseType('pull-up');
    rc.setFrameHeight(FH);
    rc.setCameraView('profile');

    rc.processKeypoints(pullupPose(200));
    rc.processKeypoints(pullupPose(140));
    rc.processKeypoints(pullupPose(70));
    rc.processKeypoints(pullupPose(140));
    rc.processKeypoints(pullupPose(200));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });
});

describe('RepCounter back-squat / front-squat modes', () => {
  function squatPose(hipY: number, kneeY: number): PoseKeypoint[] {
    return [
      kp('left_hip', 380, hipY),
      kp('right_hip', 420, hipY),
      kp('left_knee', 380, kneeY),
      kp('right_knee', 420, kneeY),
      kp('left_wrist', 300, 200),
      kp('right_wrist', 500, 200),
      kp('left_shoulder', 300, 240),
      kp('right_shoulder', 500, 240),
    ];
  }

  it('counts a valid back squat when the lifter reaches depth and stands back up', () => {
    const rc = new RepCounter();
    rc.setExerciseType('back-squat');
    rc.setFrameHeight(FH);

    // standing: hipY=200, kneeY=320 → gap=(200-320)/480=-0.25 → top
    rc.processKeypoints(squatPose(200, 320));
    // descending: hipY=260, kneeY=320 → gap=-0.125 → drive
    rc.processKeypoints(squatPose(260, 320));
    // depth: hipY=320, kneeY=320 → gap=0 → bottom
    rc.processKeypoints(squatPose(320, 320));
    // ascending
    rc.processKeypoints(squatPose(260, 320));
    // standing again → completes rep
    rc.processKeypoints(squatPose(200, 320));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a squat as failed when depth is not reached', () => {
    const rc = new RepCounter();
    rc.setExerciseType('front-squat');
    rc.setFrameHeight(FH);

    rc.processKeypoints(squatPose(200, 320));
    rc.processKeypoints(squatPose(250, 320)); // gap=-0.146 → still drive
    rc.processKeypoints(squatPose(200, 320)); // back to standing → failed

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });
});

describe('RepCounter deadlift / rdl modes', () => {
  it('counts a valid deadlift when the wrist goes from floor to lockout and back', () => {
    const rc = new RepCounter();
    rc.setExerciseType('deadlift');
    rc.setFrameHeight(FH);

    // bottom: wrist near floor (y=400, normY≈0.83)
    rc.processKeypoints(extendedArmPose('right', 400));
    // pulling up
    rc.processKeypoints(extendedArmPose('right', 320));
    // lockout: wrist at hip (y=270, normY≈0.5625)
    rc.processKeypoints(extendedArmPose('right', 270));
    // descending
    rc.processKeypoints(extendedArmPose('right', 320));
    // back to floor → completes rep
    rc.processKeypoints(extendedArmPose('right', 400));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('counts an RDL starting from the top (wrist at hip → mid-shin → hip)', () => {
    const rc = new RepCounter();
    rc.setExerciseType('rdl');
    rc.setFrameHeight(FH);

    // Start at lockout
    rc.processKeypoints(extendedArmPose('right', 270));
    // Hinge down
    rc.processKeypoints(extendedArmPose('right', 350));
    // Mid-shin (wrist near floor) — bottom reached
    rc.processKeypoints(extendedArmPose('right', 400));
    // Stand back up
    rc.processKeypoints(extendedArmPose('right', 320));
    rc.processKeypoints(extendedArmPose('right', 270));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });
});

describe('RepCounter pushup mode', () => {
  function pushupPose(elbowAngleDeg: number): PoseKeypoint[] {
    // shoulder above elbow; wrist placed so that the angle at elbow is lbowAngleDeg.
    const sx = 300, sy = 200;
    const ex = 300, ey = 280;
    const seLen = 80;
    const ewLen = 80;
    // shoulder→elbow direction = (0, 1). We rotate (0, 1) by (180-angle) to get elbow→wrist.
    const theta = ((180 - elbowAngleDeg) * Math.PI) / 180;
    const dx = -Math.sin(theta) * ewLen; // rotate (0,1) by theta → (-sin, cos)
    const dy = Math.cos(theta) * ewLen;
    const wx = ex + dx;
    const wy = ey + dy;
    return [
      kp('right_shoulder', sx, sy),
      kp('left_shoulder', 500, sy),
      kp('right_elbow', ex, ey),
      kp('right_wrist', wx, wy),
      kp('nose', 400, 150),
    ];
  }

  it('counts a valid pushup when the lifter goes from top to bottom and back to top', () => {
    const rc = new RepCounter();
    rc.setExerciseType('pushup');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    rc.processKeypoints(pushupPose(170)); // top — locked out
    rc.processKeypoints(pushupPose(140)); // descending
    rc.processKeypoints(pushupPose(90));  // bottom
    rc.processKeypoints(pushupPose(140)); // pressing up
    rc.processKeypoints(pushupPose(170)); // back to top — completes rep

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a pushup as failed when the lifter never reaches the bottom', () => {
    const rc = new RepCounter();
    rc.setExerciseType('pushup');
    rc.setSide('right');
    rc.setFrameHeight(FH);

    rc.processKeypoints(pushupPose(170)); // top
    rc.processKeypoints(pushupPose(130)); // partial — between top and bottom thresholds
    rc.processKeypoints(pushupPose(170)); // back to top without reaching bottom

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });
});

describe('RepCounter lunges mode', () => {
  function lungePose(hipY: number, kneeY: number): PoseKeypoint[] {
    return [
      kp('left_hip', 380, hipY),
      kp('right_hip', 420, hipY),
      kp('left_knee', 380, kneeY),
      kp('right_knee', 420, kneeY),
      kp('left_wrist', 350, 240),
      kp('right_wrist', 450, 240),
      kp('left_shoulder', 350, 200),
      kp('right_shoulder', 450, 200),
    ];
  }

  it('counts a valid lunge with relaxed depth thresholds', () => {
    const rc = new RepCounter();
    rc.setExerciseType('lunges');
    rc.setFrameHeight(FH);

    // standing: gap = (200-320)/480 = -0.25 → top
    rc.processKeypoints(lungePose(200, 320));
    // descent
    rc.processKeypoints(lungePose(240, 320));
    // depth: gap = (280-320)/480 ≈ -0.083 → just past LUNGE_DEPTH_GAP (-0.08) → bottom
    rc.processKeypoints(lungePose(280, 320));
    // ascending
    rc.processKeypoints(lungePose(240, 320));
    // standing again → completes rep
    rc.processKeypoints(lungePose(200, 320));

    expect(rc.count).toBe(1);
    expect(rc.failed).toBe(0);
  });

  it('marks a lunge as failed when depth is not reached', () => {
    const rc = new RepCounter();
    rc.setExerciseType('lunges');
    rc.setFrameHeight(FH);

    rc.processKeypoints(lungePose(200, 320));
    rc.processKeypoints(lungePose(250, 320)); // gap=-0.146 → still drive
    rc.processKeypoints(lungePose(200, 320)); // back to standing → failed

    expect(rc.count).toBe(0);
    expect(rc.failed).toBe(1);
  });
});
