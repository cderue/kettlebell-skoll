export type CameraView = 'front' | 'profile';

export const DEFAULT_CAMERA_VIEW: CameraView = 'front';

export const ALL_CAMERA_VIEWS: readonly CameraView[] = ['front', 'profile'] as const;
