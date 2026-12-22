export const yoloPoseLandmarkNames = [
    "nose", "left_eye", "right_eye", "left_ear", "right_ear",
    "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
    "left_wrist", "right_wrist", "left_hip", "right_hip",
    "left_knee", "right_knee", "left_ankle", "right_ankle"
];

const rowSize = 57;
const rowCount = 300;
const keypointOffset = 6;
const detectionThreshold = 0.4;

export function decodeYoloPose(tensor, frame) {
    if (tensor?.dims?.join(",") !== "1,300,57" || tensor.data?.length !== rowCount * rowSize) {
        throw new Error("Unsupported YOLO26 output. Expected a [1,300,57] pose tensor.");
    }

    const { videoWidth, videoHeight, scale, padX, padY } = frame ?? {};
    if (![videoWidth, videoHeight, scale, padX, padY].every(Number.isFinite) ||
        videoWidth <= 0 || videoHeight <= 0 || scale <= 0) {
        throw new Error("Invalid YOLO26 frame transform.");
    }

    let bestOffset = -1;
    let bestConfidence = detectionThreshold;
    for (let row = 0; row < rowCount; row++) {
        const offset = row * rowSize;
        const confidence = tensor.data[offset + 4];
        if (tensor.data[offset + 5] === 0 && Number.isFinite(confidence) && confidence >= bestConfidence) {
            bestOffset = offset;
            bestConfidence = confidence;
        }
    }

    if (bestOffset < 0) return null;

    return yoloPoseLandmarkNames.map((name, index) => {
        const offset = bestOffset + keypointOffset + index * 3;
        const x = tensor.data[offset];
        const y = tensor.data[offset + 1];
        const score = tensor.data[offset + 2];
        const valid = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(score);
        return {
            name,
            x: valid ? Math.max(0, Math.min(videoWidth, (x - padX) / scale)) : 0,
            y: valid ? Math.max(0, Math.min(videoHeight, (y - padY) / scale)) : 0,
            score: valid ? Math.max(0, Math.min(1, score)) : 0
        };
    });
}
