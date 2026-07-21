import { CameraView, DEFAULT_CAMERA_VIEW } from '../../../shared/domain/camera-view';
import { ExerciseType, DEFAULT_EXERCISE_TYPE } from '../../../shared/domain/exercise-type';

export interface AppSettings {
  elbowFixationSeconds: number;
  elbowAngleMin: number;
  elbowAngleMax: number;
  requireFullBodyVisible: boolean;
  countFailedReps: boolean;
  recordingsEnabled: boolean;
  exerciseType: ExerciseType;
  cameraView: CameraView;
  poseLineThickness: number;
}

export const POSE_LINE_THICKNESS_MIN = 1;
export const POSE_LINE_THICKNESS_MAX = 8;
export const POSE_LINE_THICKNESS_DEFAULT = 2;

export const DEFAULT_SETTINGS: AppSettings = {
  elbowFixationSeconds: 1,
  elbowAngleMin: 165,
  elbowAngleMax: 180,
  requireFullBodyVisible: true,
  countFailedReps: true,
  recordingsEnabled: true,
  exerciseType: DEFAULT_EXERCISE_TYPE,
  cameraView: DEFAULT_CAMERA_VIEW,
  poseLineThickness: POSE_LINE_THICKNESS_DEFAULT,
};
