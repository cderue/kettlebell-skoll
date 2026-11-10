export type RepPhase = 'waiting' | 'backswing' | 'drive' | 'overhead' | 'descent';

export const OVERHEAD_THRESHOLD = 0.28;
export const BACKSWING_THRESHOLD = 0.68;

/**
 * Profile-view (sagittal camera angle) overhead threshold.
 *
 * When the camera films the lifter from the side, the wrist's vertical
 * trajectory is captured cleanly but the lockout position tends to read
 * slightly lower in the frame than from a front view (the arm is not
 * pointing toward the camera, so framing usually leaves more headroom).
 * We relax the zone slightly so reps still register reliably.
 */
export const OVERHEAD_THRESHOLD_PROFILE = 0.32;
export const STERNUM_FALLBACK = 0.45;
export const CHIN_FALLBACK = 0.4;
export const SCORE_THRESHOLD = 0.4;

/**
 * Top-of-swing threshold. A swing rep tops out around the lifter's shoulder
 * line rather than overhead, so we use a more permissive zone.
 */
export const SWING_TOP_THRESHOLD = 0.45;

/**
 * Top-of-clean threshold (rack position).
 *
 * A kettlebell clean finishes with the bell racked against the chest /
 * shoulder, so the wrist tops out around the sternum/clavicle line. We use
 * the same zone as the swing top.
 */
export const CLEAN_RACK_THRESHOLD = 0.45;

/** Profile-view (sagittal) variant — slightly more permissive. */
export const CLEAN_RACK_THRESHOLD_PROFILE = 0.48;

/**
 * Bottom-of-press threshold (rack position).
 *
 * A strict press starts and ends with the wrist racked at the shoulder.
 * The wrist doesn't return to the hip between reps, so we close the cycle
 * as soon as the wrist drops back into the rack zone.
 */
export const PRESS_RACK_THRESHOLD = 0.45;

/** Profile-view (sagittal) variant — slightly more permissive. */
export const PRESS_RACK_THRESHOLD_PROFILE = 0.48;

/**
 * Pull-up / chin-up thresholds, expressed as the normalized vertical gap
 * between the nose and the bar (= active wrist) line.
 *
 *   gap = noseNormY - wristNormY
 *
 * Positive gap → head below the bar. Negative gap → head above the bar
 * (chin cleared the bar, top of the rep). The signal is the same in front
 * and profile views since both wrists sit on the bar in either framing,
 * so a single threshold pair suffices for both views.
 */
export const PULLUP_BOTTOM_GAP = 0.18;
export const PULLUP_TOP_GAP = 0.0;

/**
 * Squat depth thresholds, expressed as the normalized vertical gap between
 * the hips and the knees:
 *   gap = hipNormY - kneeNormY
 * Negative gap → hips above knees (standing).
 * Near-zero or positive gap → hips at or below knees (depth reached).
 */
export const SQUAT_TOP_GAP = -0.18;
export const SQUAT_DEPTH_GAP = -0.02;

/**
 * Deadlift / RDL thresholds, expressed as the normalized vertical position
 * of the active wrist. The cycle is detected from either direction
 * (deadlift starts at the bottom, RDL starts at the top) — we only check
 * that both extremes were reached during a single attempt.
 */
export const LIFT_BOTTOM_WRIST = 0.78;
export const LIFT_TOP_WRIST = 0.58;

/**
 * Pushup elbow-angle thresholds (in degrees).
 *   Top    → elbow extended (arms locked out at the top of the rep)
 *   Bottom → elbow bent     (chest near the floor)
 */
export const PUSHUP_TOP_ANGLE = 155;
export const PUSHUP_BOTTOM_ANGLE = 110;

/**
 * Lunge depth thresholds — same signal as the squat (hip-knee gap) but
 * more permissive, since the hips don't drop as low as in a squat.
 */
export const LUNGE_TOP_GAP = -0.18;
export const LUNGE_DEPTH_GAP = -0.08;

/**
 * Maximum normalized horizontal distance between the wrist and the torso
 * midline (expressed as a fraction of shoulder separation) for the wrist to
 * count as "in contact with" the torso during the descent of a swing rep.
 */
export const SWING_TORSO_CONTACT_RATIO = 0.5;
