window.skollCamera = (() => {
    const streams = new Map();

    return {
        async start(videoId) {
            const video = document.getElementById(videoId);
            if (!video || !navigator.mediaDevices?.getUserMedia) {
                throw new Error('Camera access is not available in this browser.');
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { width: { ideal: 1280 }, height: { ideal: 800 }, facingMode: 'user' }
            });
            streams.set(videoId, stream);
            video.srcObject = stream;
            await video.play();
            return `${video.videoWidth} x ${video.videoHeight}`;
        },
        stop(videoId) {
            streams.get(videoId)?.getTracks().forEach(track => track.stop());
            streams.delete(videoId);
            const video = document.getElementById(videoId);
            if (video) video.srcObject = null;
        },
        attach(videoId, stream) {
            const video = document.getElementById(videoId);
            if (!video) throw new Error('Camera preview is not ready.');
            streams.set(videoId, stream);
            video.srcObject = stream;
            return video.play();
        },
        stream(videoId) {
            return streams.get(videoId) ?? null;
        }
    };
})();