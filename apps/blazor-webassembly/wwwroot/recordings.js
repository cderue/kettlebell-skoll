window.skollRecordings = (() => {
    const databaseName = 'half-snatch-recordings';
    const storeName = 'recordings';
    const activeRecordings = new Map();

    function openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(databaseName, 1);
            request.onupgradeneeded = () => {
                const database = request.result;
                if (!database.objectStoreNames.contains(storeName)) {
                    const store = database.createObjectStore(storeName, { keyPath: 'id' });
                    store.createIndex('startedAt', 'startedAt', { unique: false });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error ?? new Error('Unable to open recording storage.'));
        });
    }

    async function put(recording) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, 'readwrite');
            transaction.objectStore(storeName).put(recording);
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
        });
    }

    async function list() {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const request = database.transaction(storeName, 'readonly').objectStore(storeName).getAll();
            request.onsuccess = () => resolve((request.result ?? [])
                .map(({ id, startedAt, durationMs, mimeType, sizeBytes }) => ({ id, startedAt, durationMs, mimeType, sizeBytes }))
                .sort((left, right) => right.startedAt - left.startedAt));
            request.onerror = () => reject(request.error);
        });
    }

    async function start(videoId) {
        if (activeRecordings.has(videoId)) return;
        let stream = window.skollCamera.stream(videoId);
        if (!stream) {
            await window.skollCamera.start(videoId);
            stream = window.skollCamera.stream(videoId);
        }
        if (!window.MediaRecorder) throw new Error('MediaRecorder is not supported by this browser.');

        const preferredTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
        const mimeType = preferredTypes.find(type => MediaRecorder.isTypeSupported(type)) ?? '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        const chunks = [];
        const startedAt = Date.now();
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onstop = async () => {
            const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
            if (blob.size) {
                await put({
                    id: crypto.randomUUID(),
                    startedAt,
                    durationMs: Date.now() - startedAt,
                    mimeType: blob.type,
                    sizeBytes: blob.size,
                    blob
                });
                const recordings = await list();
                for (const oldRecording of recordings.slice(20)) await remove(oldRecording.id);
            }
            activeRecordings.delete(videoId);
        };
        recorder.start(1000);
        activeRecordings.set(videoId, recorder);
        setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, 180000);
    }

    async function stop(videoId) {
        const recorder = activeRecordings.get(videoId);
        if (recorder && recorder.state !== 'inactive') recorder.stop();
        await window.skollCamera.stop(videoId);
    }

    async function remove(id) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, 'readwrite');
            transaction.objectStore(storeName).delete(id);
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
        });
    }

    async function download(id) {
        const database = await openDatabase();
        const recording = await new Promise((resolve, reject) => {
            const request = database.transaction(storeName, 'readonly').objectStore(storeName).get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        if (!recording?.blob) return;
        const url = URL.createObjectURL(recording.blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `kettlebell-${recording.id}.webm`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    return { list, start, stop, remove, download };
})();