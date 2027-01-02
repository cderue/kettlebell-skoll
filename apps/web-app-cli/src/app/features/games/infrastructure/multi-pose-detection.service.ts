import { Injectable } from '@angular/core';
import { PoseLandmarker, FilesetResolver, PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { PoseKeypoint } from '@demo-workspace-cliwrap/shared-core';

const LANDMARK_NAMES: string[] = [
  'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer',
  'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear', 'mouth_left', 'mouth_right',
  'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  'left_pinky', 'right_pinky',
  'left_index', 'right_index',
  'left_thumb', 'right_thumb',
  'left_hip', 'right_hip',
  'left_knee', 'right_knee',
  'left_ankle', 'right_ankle',
  'left_heel', 'right_heel',
  'left_foot_index', 'right_foot_index',
];

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/**
 * Pose detection adapter configured for two poses (Games mode).
 * Mirrors PoseDetectionService but with numPoses=2 and returns one
 * PoseKeypoint[] per detected person.
 */
@Injectable({ providedIn: 'root' })
export class MultiPoseDetectionService {
  private landmarker: PoseLandmarker | null = null;
  private lastTimestamp = -1;

  async initialize(): Promise<void> {
    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    try {
      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numPoses: 2,
      });
    } catch {
      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numPoses: 2,
      });
    }
  }

  detectPoses(video: HTMLVideoElement): PoseKeypoint[][] {
    if (!this.landmarker || video.readyState < 2) return [];

    const timestamp = performance.now();
    if (timestamp <= this.lastTimestamp) return [];
    this.lastTimestamp = timestamp;

    let result: PoseLandmarkerResult;
    try {
      result = this.landmarker.detectForVideo(video, timestamp);
    } catch {
      return [];
    }

    if (!result.landmarks || result.landmarks.length === 0) return [];

    const w = video.videoWidth;
    const h = video.videoHeight;

    return result.landmarks.map(personLandmarks =>
      personLandmarks.map((lm, i) => ({
        x: lm.x * w,
        y: lm.y * h,
        score: lm.visibility ?? 1,
        name: LANDMARK_NAMES[i] ?? `landmark_${i}`,
      })),
    );
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.lastTimestamp = -1;
  }
}
