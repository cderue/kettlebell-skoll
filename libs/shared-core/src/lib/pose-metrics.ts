import { ActiveSide } from './shared-core.models';
import { PoseKeypoint } from './keypoint';
import { SCORE_THRESHOLD, SWING_TORSO_CONTACT_RATIO } from './rep-phase';

export function computeElbowAngleDeg(
  keypoints: PoseKeypoint[],
  wristName: string | null,
  fallback: number | null,
): number | null {
  const side: 'left' | 'right' | null =
    wristName === 'left_wrist' ? 'left' :
    wristName === 'right_wrist' ? 'right' :
    null;
  if (!side) return fallback;

  const shoulder = keypoints.find(k => k.name === `${side}_shoulder`);
  const elbow = keypoints.find(k => k.name === `${side}_elbow`);
  const wrist = keypoints.find(k => k.name === `${side}_wrist`);
  if (!shoulder || !elbow || !wrist) return fallback;
  if ((shoulder.score ?? 0) < SCORE_THRESHOLD) return fallback;
  if ((elbow.score ?? 0) < SCORE_THRESHOLD) return fallback;
  if ((wrist.score ?? 0) < SCORE_THRESHOLD) return fallback;

  const v1x = shoulder.x - elbow.x;
  const v1y = shoulder.y - elbow.y;
  const v2x = wrist.x - elbow.x;
  const v2y = wrist.y - elbow.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 === 0 || m2 === 0) return fallback;

  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function computeSternumAndChin(
  keypoints: PoseKeypoint[],
  frameHeight: number,
  fallbackSternumNormY: number,
  fallbackChinNormY: number,
): { sternumNormY: number; chinNormY: number } {
  const leftShoulder = keypoints.find(k => k.name === 'left_shoulder');
  const rightShoulder = keypoints.find(k => k.name === 'right_shoulder');
  const nose = keypoints.find(k => k.name === 'nose');
  const leftShoulderOk = leftShoulder && (leftShoulder.score ?? 0) >= SCORE_THRESHOLD;
  const rightShoulderOk = rightShoulder && (rightShoulder.score ?? 0) >= SCORE_THRESHOLD;

  if (!leftShoulderOk || !rightShoulderOk) {
    return { sternumNormY: fallbackSternumNormY, chinNormY: fallbackChinNormY };
  }

  const shoulderY = ((leftShoulder!.y + rightShoulder!.y) / 2) / frameHeight;
  if (nose && (nose.score ?? 0) >= SCORE_THRESHOLD) {
    const noseY = nose.y / frameHeight;
    return { sternumNormY: shoulderY, chinNormY: noseY + (shoulderY - noseY) * 0.6 };
  }

  return { sternumNormY: shoulderY, chinNormY: Math.max(0, shoulderY - 0.05) };
}

export function activeWrist(
  keypoints: PoseKeypoint[],
  side: ActiveSide,
  attemptInProgress: boolean,
  lockedWristName: string | null,
): PoseKeypoint | null {
  const leftWrist = keypoints.find(k => k.name === 'left_wrist');
  const rightWrist = keypoints.find(k => k.name === 'right_wrist');
  if (attemptInProgress && lockedWristName) {
    const locked = keypoints.find(k => k.name === lockedWristName);
    if (locked && (locked.score ?? 0) >= SCORE_THRESHOLD) return locked;
  }

  const candidates: PoseKeypoint[] = [];
  if ((side === 'left' || side === 'auto') && leftWrist && (leftWrist.score ?? 0) >= SCORE_THRESHOLD) candidates.push(leftWrist);
  if ((side === 'right' || side === 'auto') && rightWrist && (rightWrist.score ?? 0) >= SCORE_THRESHOLD) candidates.push(rightWrist);
  if (candidates.length === 0) return null;
  return candidates.reduce((best, candidate) => (candidate.y < best.y ? candidate : best));
}

export function computeHipKneeGap(keypoints: PoseKeypoint[], frameHeight: number): number | null {
  const leftHip = keypoints.find(k => k.name === 'left_hip');
  const rightHip = keypoints.find(k => k.name === 'right_hip');
  const leftKnee = keypoints.find(k => k.name === 'left_knee');
  const rightKnee = keypoints.find(k => k.name === 'right_knee');
  const hips = [leftHip, rightHip].filter(k => k && (k.score ?? 0) >= SCORE_THRESHOLD) as PoseKeypoint[];
  const knees = [leftKnee, rightKnee].filter(k => k && (k.score ?? 0) >= SCORE_THRESHOLD) as PoseKeypoint[];
  if (hips.length === 0 || knees.length === 0) return null;

  const hipY = hips.reduce((sum, keypoint) => sum + keypoint.y, 0) / hips.length / frameHeight;
  const kneeY = knees.reduce((sum, keypoint) => sum + keypoint.y, 0) / knees.length / frameHeight;
  return hipY - kneeY;
}

export function isWristTouchingTorso(wrist: PoseKeypoint, keypoints: PoseKeypoint[]): boolean {
  const leftShoulder = keypoints.find(k => k.name === 'left_shoulder');
  const rightShoulder = keypoints.find(k => k.name === 'right_shoulder');
  const leftHip = keypoints.find(k => k.name === 'left_hip');
  const rightHip = keypoints.find(k => k.name === 'right_hip');
  const leftShoulderOk = leftShoulder && (leftShoulder.score ?? 0) >= SCORE_THRESHOLD;
  const rightShoulderOk = rightShoulder && (rightShoulder.score ?? 0) >= SCORE_THRESHOLD;
  if (!leftShoulderOk || !rightShoulderOk) return false;

  const shoulderMidX = (leftShoulder!.x + rightShoulder!.x) / 2;
  const shoulderMidY = (leftShoulder!.y + rightShoulder!.y) / 2;
  const shoulderSep = Math.abs(leftShoulder!.x - rightShoulder!.x);
  if (shoulderSep <= 0) return false;

  const leftHipOk = leftHip && (leftHip.score ?? 0) >= SCORE_THRESHOLD;
  const rightHipOk = rightHip && (rightHip.score ?? 0) >= SCORE_THRESHOLD;
  const hipY = leftHipOk && rightHipOk ? (leftHip!.y + rightHip!.y) / 2 : shoulderMidY + shoulderSep;

  if (wrist.y < shoulderMidY - shoulderSep * 0.1) return false;
  if (wrist.y > hipY + shoulderSep * 0.2) return false;

  const horizontalDist = Math.abs(wrist.x - shoulderMidX);
  return horizontalDist <= shoulderSep * SWING_TORSO_CONTACT_RATIO;
}