import { View } from '@nativescript/core';
import { registerElement } from '@nativescript/angular';

export type MediaPipeCameraPosition = 'front' | 'back';

export interface MediaPipeKeypoint {
  x: number;
  y: number;
  z: number;
  visibility: number;
  name: string;
}

/** iOS is not implemented yet; this app currently targets Android only. */
export class MediaPipePoseView extends View {
  static detectionEvent = 'detection';

  cameraPosition: MediaPipeCameraPosition = 'front';

  hasCameraPermission(): boolean {
    return false;
  }

  requestCameraPermission(): Promise<void> {
    return Promise.reject(new Error('MediaPipePoseView is not implemented on iOS yet.'));
  }

  startPreview(): Promise<void> {
    return Promise.reject(new Error('MediaPipePoseView is not implemented on iOS yet.'));
  }

  stopPreview(): void {
    /* no-op */
  }

  getActualSize(): { width: number; height: number } {
    return { width: 0, height: 0 };
  }
}

registerElement('MediaPipePoseView', () => MediaPipePoseView);
