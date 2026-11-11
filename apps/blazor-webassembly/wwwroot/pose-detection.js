import { FilesetResolver, PoseLandmarker } from './vendor/mediapipe/vision_bundle.mjs';

const landmarkNames = [
    'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer', 'right_eye_inner', 'right_eye', 'right_eye_outer',
    'left_ear', 'right_ear', 'mouth_left', 'mouth_right', 'left_shoulder', 'right_shoulder', 'left_elbow',
    'right_elbow', 'left_wrist', 'right_wrist', 'left_pinky', 'right_pinky', 'left_index', 'right_index',
    'left_thumb', 'right_thumb', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle',
    'right_ankle', 'left_heel', 'right_heel', 'left_foot_index', 'right_foot_index'
];

const activeDetections = new Map();

window.skollPose = {
    async start(videoId, dotnetReference) {
        await this.stop(videoId);
        const video = document.getElementById(videoId);
        if (!video) throw new Error('Camera preview is not ready.');

        const wasmBase = new URL('./vendor/mediapipe/wasm/', document.baseURI).toString();
        const modelUrl = new URL('./models/pose_landmarker_lite.task', document.baseURI).toString();
        const vision = await FilesetResolver.forVisionTasks(wasmBase);
        let landmarker;
        try {
            landmarker = await PoseLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
                runningMode: 'VIDEO',
                numPoses: 1
            });
        } catch {
            landmarker = await PoseLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
                runningMode: 'VIDEO',
                numPoses: 1
            });
        }

        const state = { landmarker, frameId: 0, lastDispatch: 0, stopped: false };
        activeDetections.set(videoId, state);
        const detectFrame = async timestamp => {
            if (state.stopped) return;
            state.frameId = requestAnimationFrame(detectFrame);
            if (video.readyState < 2 || video.videoWidth === 0 || timestamp - state.lastDispatch < 100) return;
            state.lastDispatch = timestamp;
            try {
                const result = landmarker.detectForVideo(video, timestamp);
                const landmarks = result.landmarks?.[0];
                if (!landmarks) return;
                const keypoints = landmarks.map((point, index) => ({
                    name: landmarkNames[index] ?? `landmark_${index}`,
                    x: point.x * video.videoWidth,
                    y: point.y * video.videoHeight,
                    score: point.visibility ?? 1
                }));
                await dotnetReference.invokeMethodAsync('OnPoseDetected', keypoints, video.videoHeight, timestamp);
            } catch (error) {
                if (!state.stopped) console.error('Pose detection failed.', error);
            }
        };
        state.frameId = requestAnimationFrame(detectFrame);
    },
    async stop(videoId) {
        const state = activeDetections.get(videoId);
        if (!state) return;
        state.stopped = true;
        cancelAnimationFrame(state.frameId);
        state.landmarker.close();
        activeDetections.delete(videoId);
    }
};