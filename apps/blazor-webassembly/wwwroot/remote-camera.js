const peerIceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
];

window.skollRemoteCamera = (() => {
    let hostPeer;
    let hostCall;
    let senderPeer;
    let senderCall;
    let senderStream;

    function peerOptions() { return { config: { iceServers: peerIceServers } }; }

    async function stopHost(videoId) {
        try { hostCall?.close(); } catch { }
        try { hostPeer?.destroy(); } catch { }
        hostCall = undefined;
        hostPeer = undefined;
        await window.skollPose.stop(videoId);
        const video = document.getElementById(videoId);
        if (video) video.srcObject = null;
    }

    async function stopSender(videoId) {
        try { senderCall?.close(); } catch { }
        try { senderPeer?.destroy(); } catch { }
        senderStream?.getTracks().forEach(track => track.stop());
        senderCall = undefined;
        senderPeer = undefined;
        senderStream = undefined;
        const video = document.getElementById(videoId);
        if (video) video.srcObject = null;
    }

    return {
        async startHost(videoId, dotnetReference) {
            await stopHost(videoId);
            const id = `kbhsc-${crypto.randomUUID().slice(0, 8)}`;
            hostPeer = new Peer(id, peerOptions());
            return new Promise((resolve, reject) => {
                hostPeer.on('open', peerId => resolve({
                    peerId,
                    remoteUrl: `${location.origin}/remote/${peerId}`
                }));
                hostPeer.on('error', error => reject(new Error(error.message ?? String(error))));
                hostPeer.on('call', incoming => {
                    hostCall = incoming;
                    incoming.answer();
                    incoming.on('stream', async stream => {
                        await window.skollCamera.attach(videoId, stream);
                        await dotnetReference.invokeMethodAsync('OnRemoteCameraConnected');
                    });
                    incoming.on('error', error => dotnetReference.invokeMethodAsync('OnRemoteCameraError', error.message ?? String(error)));
                });
            });
        },
        async connectSender(videoId, hostId, facing) {
            await stopSender(videoId);
            try {
                senderStream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }
                });
            } catch (error) {
                throw new Error(window.skollCamera.describeError(error));
            }
            await window.skollCamera.attach(videoId, senderStream);
            senderPeer = new Peer(peerOptions());
            return new Promise((resolve, reject) => {
                senderPeer.on('open', () => {
                    senderCall = senderPeer.call(hostId, senderStream);
                    const settle = () => resolve();
                    senderCall.on('stream', settle);
                    senderCall.on('error', error => reject(new Error(error.message ?? String(error))));
                    setTimeout(settle, 2500);
                });
                senderPeer.on('error', error => reject(new Error(error.message ?? String(error))));
            });
        },
        stopHost,
        stopSender
    };
})();