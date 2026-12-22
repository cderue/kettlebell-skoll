const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join, sep } = require("node:path");
const { pathToFileURL } = require("node:url");
const { test } = require("node:test");
const vm = require("node:vm");

function poseTensor() {
    return { dims: [1, 300, 57], data: new Float32Array(300 * 57) };
}

test("decodes the highest-confidence COCO person and maps points back to the video frame", async () => {
    const { decodeYoloPose } = await import("./wwwroot/yolo-pose.mjs");
    const tensor = poseTensor();
    const rowSize = 57;
    const first = 0;
    const second = rowSize;
    tensor.data[first + 4] = 0.8;
    tensor.data[first + 5] = 0;
    tensor.data[second + 4] = 0.95;
    tensor.data[second + 5] = 0;
    for (let index = 0; index < 17; index++) {
        const offset = second + 6 + index * 3;
        tensor.data[offset] = 100 + index;
        tensor.data[offset + 1] = 200 + index;
        tensor.data[offset + 2] = 0.9;
    }

    const keypoints = decodeYoloPose(tensor, {
        videoWidth: 640, videoHeight: 480, scale: 1, padX: 0, padY: 80
    });
    const wrist = keypoints.find(point => point.name === "left_wrist");
    assert.equal(keypoints.length, 17);
    assert.deepEqual({ name: wrist.name, x: wrist.x, y: wrist.y }, { name: "left_wrist", x: 109, y: 129 });
    assert.ok(Math.abs(wrist.score - 0.9) < 1e-6);
});

test("ignores non-person detections and returns no pose below the detection threshold", async () => {
    const { decodeYoloPose } = await import("./wwwroot/yolo-pose.mjs");
    const tensor = poseTensor();
    tensor.data[4] = 0.99;
    tensor.data[5] = 1;
    tensor.data[57 + 4] = 0.39;
    tensor.data[57 + 5] = 0;

    assert.equal(decodeYoloPose(tensor, {
        videoWidth: 640, videoHeight: 480, scale: 1, padX: 0, padY: 0
    }), null);
});

test("rejects output shapes that do not match the pinned YOLO26 ONNX model", async () => {
    const { decodeYoloPose } = await import("./wwwroot/yolo-pose.mjs");
    assert.throws(() => decodeYoloPose({ dims: [1, 57, 300], data: new Float32Array(300 * 57) }, {
        videoWidth: 640, videoHeight: 480, scale: 1, padX: 0, padY: 0
    }), /Expected a \[1,300,57\]/);
});

test("reports tracking loss to the counter when YOLO returns no person", async () => {
    const { decodeYoloPose } = await import("./wwwroot/yolo-pose.mjs");
    const detector = readFileSync(join(__dirname, "wwwroot", "pose-detection.js"), "utf8");
    const calls = [];
    const context = vm.createContext({ window: {}, decodeYoloPose });
    vm.runInContext(detector.replace(/^import .+;\r?$/m, ""), context);
    vm.runInContext(`prepareYoloInput = () => ({
        tensor: { dispose() {} },
        transform: { videoWidth: 640, videoHeight: 480, scale: 1, padX: 0, padY: 0 }
    });`, context);
    const state = {
        inputName: "images",
        outputName: "output",
        session: { run: async () => ({ output: { ...poseTensor(), dispose() {} } }) },
        stopped: false
    };
    const reference = { invokeMethodAsync: async (...args) => calls.push(args) };
    await context.detectYoloFrame({ videoHeight: 480 }, state, reference, 1500);

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "OnPoseDetected");
    assert.equal(calls[0][1].length, 0);
    assert.equal(calls[0][2], 480);
    assert.equal(calls[0][3], 1500);
    assert.equal(state.inferencePending, false);

    state.stopped = true;
    await context.detectYoloFrame({ videoHeight: 480 }, state, reference, 1600);
    assert.equal(calls.length, 1, "stopped detection does not dispatch a callback");
});

test("routes every supported movement through YOLO with the keypoints its counter needs", async () => {
    const { yoloPoseLandmarkNames } = await import("./wwwroot/yolo-pose.mjs");
    const detector = readFileSync(join(__dirname, "wwwroot", "pose-detection.js"), "utf8");
    const counter = readFileSync(join(__dirname, "RepCounter.cs"), "utf8");
    const settings = readFileSync(join(__dirname, "Pages", "Settings.razor"), "utf8");
    const movementLandmarks = {
        "half-snatch": ["left_wrist", "right_wrist", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow", "nose"],
        "swing": ["left_wrist", "right_wrist", "left_shoulder", "right_shoulder", "left_hip", "right_hip"],
        "kb-clean": ["left_wrist", "right_wrist"],
        "kb-press": ["left_wrist", "right_wrist"],
        "pull-up": ["left_wrist", "right_wrist", "nose"],
        "chin-up": ["left_wrist", "right_wrist", "nose"],
        "back-squat": ["left_wrist", "right_wrist", "left_hip", "right_hip", "left_knee", "right_knee"],
        "front-squat": ["left_wrist", "right_wrist", "left_hip", "right_hip", "left_knee", "right_knee"],
        "lunges": ["left_wrist", "right_wrist", "left_hip", "right_hip", "left_knee", "right_knee"],
        "deadlift": ["left_wrist", "right_wrist"],
        "rdl": ["left_wrist", "right_wrist"],
        "pushup": ["left_wrist", "right_wrist", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow"]
    };
    const exerciseOptions = settings.match(/private static readonly \(string Value, string Label\)\[\] exercises = \[([\s\S]*?)\];/)?.[1];
    const configuredMovements = [...(exerciseOptions ?? "").matchAll(/\("([^"]+)"/g)].map(match => match[1]).sort();

    assert.match(detector, /async start\(videoId, dotnetReference\)[\s\S]*const state = await createYoloState\(\);/);
    assert.doesNotMatch(detector, /MediaPipe|mediapipe|PoseLandmarker|FilesetResolver/i);
    assert.deepEqual(configuredMovements, Object.keys(movementLandmarks).sort());
    for (const [exercise, requiredLandmarks] of Object.entries(movementLandmarks)) {
        if (exercise === "half-snatch") assert.ok(counter.includes('"half-snatch"'));
        else assert.ok(counter.includes(`case "${exercise}"`), `${exercise} remains supported by RepCounter`);
        for (const landmark of requiredLandmarks)
            assert.ok(yoloPoseLandmarkNames.includes(landmark), `${exercise} requires emitted landmark ${landmark}`);
    }
});

test("runs the bundled YOLO26 ONNX model with the browser-compatible WASM runtime", async () => {
    const runtimeDirectory = join(__dirname, "wwwroot", "vendor", "onnxruntime");
    const ort = await import(pathToFileURL(join(runtimeDirectory, "ort.wasm.min.mjs")).href);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = pathToFileURL(`${runtimeDirectory}${sep}`).href;
    const model = readFileSync(join(__dirname, "wwwroot", "models", "yolo26n-pose.onnx"));
    const session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
    let input;
    let outputs;
    try {
        assert.deepEqual(session.inputMetadata[0].shape, [1, 3, 640, 640]);
        assert.deepEqual(session.outputMetadata[0].shape, [1, 300, 57]);
        input = new ort.Tensor("float32", new Float32Array(3 * 640 * 640), [1, 3, 640, 640]);
        outputs = await session.run({ [session.inputNames[0]]: input });
        assert.deepEqual(Array.from(outputs[session.outputNames[0]].dims), [1, 300, 57]);
    } finally {
        input?.dispose();
        for (const output of Object.values(outputs ?? {})) output.dispose();
        await session.release();
    }
});

test("caches the ONNX model for published offline sessions", async () => {
    let installHandler;
    const cachedRequests = [];
    class RequestStub {
        constructor(url, options) {
            this.url = url;
            this.options = options;
        }
    }

    const self = {
        origin: "https://app.example",
        assetsManifest: {
            version: "test",
            assets: [
                { url: "models/yolo26n-pose.onnx", hash: "sha256-model" },
                { url: "vendor/onnxruntime/ort-wasm-simd-threaded.mjs", hash: "sha256-glue" },
                { url: "notes.txt", hash: "sha256-notes" }
            ]
        },
        importScripts() {},
        addEventListener(name, handler) {
            if (name === "install") installHandler = handler;
        }
    };
    const context = {
        self,
        URL,
        Request: RequestStub,
        caches: {
            open: async () => ({ addAll: async requests => cachedRequests.push(...requests) })
        },
        console: { info() {} }
    };
    vm.runInNewContext(readFileSync(join(__dirname, "wwwroot", "service-worker.published.js"), "utf8"), context);

    let installTask;
    installHandler({ waitUntil(task) { installTask = task; } });
    await installTask;
    assert.deepEqual(cachedRequests.map(request => request.url), [
        "models/yolo26n-pose.onnx",
        "vendor/onnxruntime/ort-wasm-simd-threaded.mjs"
    ]);
});
