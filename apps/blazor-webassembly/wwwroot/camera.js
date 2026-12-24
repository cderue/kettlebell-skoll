window.skollLanguage = {
    current() {
        try { return localStorage.getItem('half-snatch-lang') === 'en' ? 'en' : 'fr'; } catch { return 'fr'; }
    },
    apply(code) {
        document.documentElement.lang = code === 'en' ? 'en' : 'fr';
    },
    text(english, french) {
        return this.current() === 'fr' ? french : english;
    }
};

window.skollCamera = (() => {
    const streams = new Map();

    // getUserMedia rejects with a DOMException whose stack is undefined, which Blazor would render as "message undefined".
    function describeCameraError(error) {
        const t = (en, fr) => window.skollLanguage.text(en, fr);
        switch (error?.name) {
            case 'NotFoundError':
            case 'DevicesNotFoundError':
                return t('No camera was found on this device.', 'Aucune caméra n’a été trouvée sur cet appareil.');
            case 'NotAllowedError':
            case 'PermissionDeniedError':
                return t('Camera access was denied. Allow the camera in the browser settings.', 'L’accès à la caméra a été refusé. Autorisez la caméra dans les réglages du navigateur.');
            case 'NotReadableError':
            case 'TrackStartError':
                return t('The camera is already in use by another application.', 'La caméra est déjà utilisée par une autre application.');
            case 'OverconstrainedError':
                return t('The camera does not support the requested resolution.', 'La caméra ne prend pas en charge la résolution demandée.');
            case 'SecurityError':
                return t('Camera access requires HTTPS or localhost.', 'L’accès à la caméra nécessite HTTPS ou localhost.');
            default:
                return error?.message || t('The camera could not be started.', 'La caméra n’a pas pu démarrer.');
        }
    }

    return {
        async start(videoId) {
            const video = document.getElementById(videoId);
            if (!video || !navigator.mediaDevices?.getUserMedia) {
                throw new Error(window.skollLanguage.text('Camera access is not available in this browser.', 'L’accès à la caméra n’est pas disponible dans ce navigateur.'));
            }

            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { width: { ideal: 1280 }, height: { ideal: 800 }, facingMode: 'user' }
                });
            } catch (error) {
                throw new Error(describeCameraError(error));
            }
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
            if (!video) throw new Error(window.skollLanguage.text('Camera preview is not ready.', 'L’aperçu caméra n’est pas prêt.'));
            streams.set(videoId, stream);
            video.srcObject = stream;
            return video.play();
        },
        stream(videoId) {
            return streams.get(videoId) ?? null;
        },
        describeError: describeCameraError
    };
})();