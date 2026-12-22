import { decodeYoloPose } from './yolo-pose.mjs';

const yoloInputSize = 640;
const activeDetections = new Map();

async function createYoloState() {
    const ort = await import('./vendor/onnxruntime/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = new URL('./vendor/onnxruntime/', document.baseURI).toString();

    const modelUrl = new URL('./models/yolo26n-pose.onnx', document.baseURI).toString();
    const session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'] });
    const input = session.inputMetadata?.[0];
    const output = session.outputMetadata?.[0];
    if (input?.shape?.join(',') !== '1,3,640,640' || output?.shape?.join(',') !== '1,300,57') {
        await session.release();
        throw new Error('The YOLO26 model must accept [1,3,640,640] and return [1,300,57].');
    }

    const canvas = document.createElement('canvas');
    canvas.width = yoloInputSize;
    canvas.height = yoloInputSize;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
        await session.release();
        throw new Error('Could not prepare the YOLO26 camera frame.');
    }

    return {
        ort,
        session,
        inputName: session.inputNames[0],
        outputName: session.outputNames[0],
        canvas,
        context,
        inferencePending: false,
        inferenceTask: null,
        frameId: 0,
        lastDispatch: 0,
        stopped: false
    };
}

function prepareYoloInput(video, state) {
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const scale = Math.min(yoloInputSize / videoWidth, yoloInputSize / videoHeight);
    const resizedWidth = Math.round(videoWidth * scale);
    const resizedHeight = Math.round(videoHeight * scale);
    const padX = (yoloInputSize - resizedWidth) / 2;
    const padY = (yoloInputSize - resizedHeight) / 2;

    state.context.fillStyle = 'rgb(114, 114, 114)';
    state.context.fillRect(0, 0, yoloInputSize, yoloInputSize);
    state.context.drawImage(video, padX, padY, resizedWidth, resizedHeight);

    const pixels = state.context.getImageData(0, 0, yoloInputSize, yoloInputSize).data;
    const planeSize = yoloInputSize * yoloInputSize;
    const data = new Float32Array(planeSize * 3);
    for (let pixel = 0; pixel < planeSize; pixel++) {
        const source = pixel * 4;
        data[pixel] = pixels[source] / 255;
        data[planeSize + pixel] = pixels[source + 1] / 255;
        data[planeSize * 2 + pixel] = pixels[source + 2] / 255;
    }

    return {
        tensor: new state.ort.Tensor('float32', data, [1, 3, yoloInputSize, yoloInputSize]),
        transform: { videoWidth, videoHeight, scale, padX, padY }
    };
}

async function detectYoloFrame(video, state, dotnetReference, timestamp) {
    state.inferencePending = true;
    let input;
    let output;
    try {
        input = prepareYoloInput(video, state);
        const results = await state.session.run({ [state.inputName]: input.tensor });
        output = results[state.outputName];
        if (!output) throw new Error(`YOLO26 output '${state.outputName}' is missing.`);
        const keypoints = decodeYoloPose(output, input.transform);
        if (!state.stopped)
            await dotnetReference.invokeMethodAsync('OnPoseDetected', keypoints ?? [], video.videoHeight, timestamp);
    } finally {
        input?.tensor.dispose();
        output?.dispose();
        state.inferencePending = false;
    }
}

window.skollPose = {
    async start(videoId, dotnetReference) {
        await this.stop(videoId);
        const video = document.getElementById(videoId);
        if (!video) throw new Error('Camera preview is not ready.');

        const state = await createYoloState();
        activeDetections.set(videoId, state);

        const detectFrame = async timestamp => {
            if (state.stopped) return;
            state.frameId = requestAnimationFrame(detectFrame);
            if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0 ||
                timestamp - state.lastDispatch < 100 || state.inferencePending) return;
            state.lastDispatch = timestamp;

            try {
                state.inferenceTask = detectYoloFrame(video, state, dotnetReference, timestamp);
                await state.inferenceTask;
            } catch (error) {
                if (!state.stopped) console.error('Pose detection failed.', error);
            } finally {
                state.inferenceTask = null;
            }
        };
        state.frameId = requestAnimationFrame(detectFrame);
    },
    async stop(videoId) {
        const state = activeDetections.get(videoId);
        if (!state) return;
        state.stopped = true;
        cancelAnimationFrame(state.frameId);
        if (state.inferenceTask) await state.inferenceTask;
        await state.session.release();
        activeDetections.delete(videoId);
    }
};
