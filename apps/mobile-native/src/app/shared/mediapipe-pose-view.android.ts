import { Application, Http, Trace, Utils, View } from '@nativescript/core';
import { registerElement } from '@nativescript/angular';

declare const android: any;
declare const androidx: any;
declare const com: any;
declare const java: any;
declare global {
  interface ArrayConstructor {
    create(type: string, length: number): any;
  }
}

export type MediaPipeCameraPosition = 'front' | 'back';

export interface MediaPipeKeypoint {
  x: number;
  y: number;
  z: number;
  visibility: number;
  name: string;
}

// Order matches MediaPipe's 33-point BlazePose topology.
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

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const MODEL_FILE_NAME = 'pose_landmarker_lite.task';
const CAMERA_PERMISSION_REQUEST_CODE = 6712;

/**
 * Custom NativeScript view that streams camera frames through MediaPipe's
 * PoseLandmarker (CameraX + Tasks Vision), replacing the previous ML Kit
 * integration. Landmarks are emitted already normalized to [0,1].
 */
export class MediaPipePoseView extends View {
  static detectionEvent = 'detection';

  cameraPosition: MediaPipeCameraPosition = 'front';

  private frameLayout: any = null;
  private previewView: any = null;
  private cameraProvider: any = null;
  private cameraExecutor: any = null;
  private poseLandmarker: any = null;
  private modelBuffer: any = null;
  private started = false;

  createNativeView(): any {
    const context = Utils.android.getApplicationContext();
    this.frameLayout = new android.widget.FrameLayout(context);
    this.previewView = new androidx.camera.view.PreviewView(context);
    const lp = new android.widget.FrameLayout.LayoutParams(
      android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
      android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
    );
    this.frameLayout.addView(this.previewView, lp);
    return this.frameLayout;
  }

  disposeNativeView(): void {
    this.stopPreview();
    super.disposeNativeView();
  }

  hasCameraPermission(): boolean {
    const activity = Application.android.foregroundActivity ?? Application.android.startActivity;
    if (!activity) return false;
    return androidx.core.content.ContextCompat.checkSelfPermission(activity, android.Manifest.permission.CAMERA)
      === android.content.pm.PackageManager.PERMISSION_GRANTED;
  }

  requestCameraPermission(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.hasCameraPermission()) {
        resolve();
        return;
      }
      const activity = Application.android.foregroundActivity ?? Application.android.startActivity;
      if (!activity) {
        reject(new Error('No foreground activity available'));
        return;
      }
      const onResult = (args: any) => {
        if (args.requestCode !== CAMERA_PERMISSION_REQUEST_CODE) return;
        Application.android.off(Application.android.activityRequestPermissionsEvent, onResult);
        const granted = args.grantResults?.length > 0
          && args.grantResults[0] === android.content.pm.PackageManager.PERMISSION_GRANTED;
        if (granted) resolve(); else reject(new Error('Camera permission denied'));
      };
      Application.android.on(Application.android.activityRequestPermissionsEvent, onResult);
      androidx.core.app.ActivityCompat.requestPermissions(activity, [android.Manifest.permission.CAMERA], CAMERA_PERMISSION_REQUEST_CODE);
    });
  }

  async startPreview(): Promise<void> {
    if (this.started) return;
    this.started = true;
    try {
      await this.loadModelIfNeeded();
      this.initPoseLandmarker();
      await this.bindCamera();
    } catch (error) {
      this.started = false;
      throw error;
    }
  }

  stopPreview(): void {
    this.started = false;
    if (this.cameraProvider) {
      try { this.cameraProvider.unbindAll(); } catch { /* already unbound */ }
      this.cameraProvider = null;
    }
    const poseLandmarker = this.poseLandmarker;
    this.poseLandmarker = null;
    if (!poseLandmarker) return;
    const close = new java.lang.Runnable({
      run: () => {
        try { poseLandmarker.close(); } catch { /* already closed */ }
      },
    });
    if (this.cameraExecutor) {
      this.cameraExecutor.execute(close);
    } else {
      close.run();
    }
  }

  getActualSize(): { width: number; height: number } {
    return {
      width: this.getMeasuredWidth?.() ?? 0,
      height: this.getMeasuredHeight?.() ?? 0,
    };
  }

  private async loadModelIfNeeded(): Promise<void> {
    if (this.modelBuffer) return;
    const context = Utils.android.getApplicationContext();
    const file = new java.io.File(context.getFilesDir(), MODEL_FILE_NAME);
    if (!file.exists() || file.length() === 0) {
      await Http.getFile(MODEL_URL, file.getAbsolutePath());
    }
    const input = new java.io.FileInputStream(file);
    const channel = input.getChannel();
    this.modelBuffer = channel.map(java.nio.channels.FileChannel.MapMode.READ_ONLY, 0, channel.size());
    channel.close();
    input.close();
  }

  private initPoseLandmarker(): void {
    const context = Utils.android.getApplicationContext();
    const baseOptions = com.google.mediapipe.tasks.core.BaseOptions.builder()
      .setModelAssetBuffer(this.modelBuffer)
      .build();

    const options = com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker.PoseLandmarkerOptions.builder()
      .setBaseOptions(baseOptions)
      .setRunningMode(com.google.mediapipe.tasks.vision.core.RunningMode.LIVE_STREAM)
      .setNumPoses(java.lang.Integer.valueOf(1))
      .setResultListener(new com.google.mediapipe.tasks.core.OutputHandler.ResultListener({
        run: (result: any) => this.onPoseResult(result),
      }))
      .setErrorListener(new com.google.mediapipe.tasks.core.ErrorListener({
        error: (e: any) => {
          if (Trace.isEnabled()) Trace.write(`MediaPipe pose error: ${e}`, 'MediaPipePoseView');
        },
      }))
      .build();

    this.poseLandmarker = com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker.createFromOptions(context, options);
  }

  private bindCamera(): Promise<void> {
    return new Promise((resolve, reject) => {
      const context = Utils.android.getApplicationContext();
      const activity = Application.android.foregroundActivity ?? Application.android.startActivity;
      const future = androidx.camera.lifecycle.ProcessCameraProvider.getInstance(context);
      const mainExecutor = androidx.core.content.ContextCompat.getMainExecutor(context);
      future.addListener(new java.lang.Runnable({
        run: () => {
          try {
            this.cameraProvider = future.get();
            const preview = new androidx.camera.core.Preview.Builder().build();
            preview.setSurfaceProvider(this.previewView.getSurfaceProvider());

            if (!this.cameraExecutor) {
              this.cameraExecutor = java.util.concurrent.Executors.newSingleThreadExecutor();
            }

            const analysis = new androidx.camera.core.ImageAnalysis.Builder()
              .setBackpressureStrategy(androidx.camera.core.ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
              .setOutputImageFormat(androidx.camera.core.ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
              .build();

            const isFrontCamera = this.cameraPosition === 'front';
            analysis.setAnalyzer(this.cameraExecutor, new androidx.camera.core.ImageAnalysis.Analyzer({
              analyze: (imageProxy: any) => this.onFrame(imageProxy, isFrontCamera),
            }));

            const selector = isFrontCamera
              ? androidx.camera.core.CameraSelector.DEFAULT_FRONT_CAMERA
              : androidx.camera.core.CameraSelector.DEFAULT_BACK_CAMERA;

            const useCases = Array.create(androidx.camera.core.UseCase, 2);
            useCases[0] = preview;
            useCases[1] = analysis;
            this.cameraProvider.unbindAll();
            this.cameraProvider.bindToLifecycle(activity, selector, useCases);
            resolve();
          } catch (error) {
            reject(error);
          }
        },
      }), mainExecutor);
    });
  }

  private onFrame(imageProxy: any, isFrontCamera: boolean): void {
    try {
      if (!this.started || !this.poseLandmarker) {
        imageProxy.close();
        return;
      }
      const frameTime = android.os.SystemClock.uptimeMillis();
      const width = imageProxy.getWidth();
      const height = imageProxy.getHeight();
      const bitmap = android.graphics.Bitmap.createBitmap(width, height, android.graphics.Bitmap.Config.ARGB_8888);
      bitmap.copyPixelsFromBuffer(imageProxy.getPlanes()[0].getBuffer());
      const rotation = imageProxy.getImageInfo().getRotationDegrees();
      imageProxy.close();

      const matrix = new android.graphics.Matrix();
      matrix.postRotate(rotation);
      if (isFrontCamera) {
        matrix.postScale(-1, 1, width, height);
      }
      const rotatedBitmap = android.graphics.Bitmap.createBitmap(bitmap, 0, 0, width, height, matrix, true);
      const mpImage = new com.google.mediapipe.framework.image.BitmapImageBuilder(rotatedBitmap).build();
      this.poseLandmarker?.detectAsync(mpImage, frameTime);
    } catch (error) {
      try { imageProxy.close(); } catch { /* already closed */ }
      if (Trace.isEnabled()) Trace.write(`MediaPipe frame error: ${error}`, 'MediaPipePoseView');
    }
  }

  private onPoseResult(result: any): void {
    const posesList = result?.landmarks ? result.landmarks() : null;
    if (!posesList || posesList.size() === 0) {
      this.notify({ eventName: MediaPipePoseView.detectionEvent, object: this, data: [] as MediaPipeKeypoint[] });
      return;
    }
    const first = posesList.get(0);
    const count = first.size();
    const keypoints: MediaPipeKeypoint[] = [];
    for (let i = 0; i < count; i++) {
      const lm = first.get(i);
      const visibility = lm.visibility?.().isPresent?.() ? lm.visibility().get() : 1;
      keypoints.push({
        x: lm.x(),
        y: lm.y(),
        z: lm.z(),
        visibility,
        name: LANDMARK_NAMES[i] ?? `landmark_${i}`,
      });
    }
    this.notify({ eventName: MediaPipePoseView.detectionEvent, object: this, data: keypoints });
  }
}

registerElement('MediaPipePoseView', () => MediaPipePoseView);
