import { Injectable, signal } from '@angular/core';

export interface CameraTestResult {
  ok: boolean;
  message: string;
  deviceLabel?: string;
  resolution?: string;
}

const DEFAULT_CONSTRAINTS: MediaStreamConstraints = {
  video: { width: 1280, height: 800, facingMode: 'user' },
};

const FALLBACK_CONSTRAINTS: MediaStreamConstraints[] = [
  DEFAULT_CONSTRAINTS,
  { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: 'user' } } },
  { video: { width: { ideal: 640 }, height: { ideal: 480 } } },
  { video: true },
];

@Injectable({ providedIn: 'root' })
export class CameraService {
  readonly testing = signal(false);
  readonly testResult = signal<CameraTestResult | null>(null);

  async acquire(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("La camera n'est pas prise en charge par ce navigateur.");
    }

    const attempts: string[] = [];
    for (const constraints of FALLBACK_CONSTRAINTS) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        return stream;
      } catch (err) {
        attempts.push(this.humanizeMediaError(err));
      }
    }

    const uniqueAttempts = [...new Set(attempts.filter(Boolean))];
    const suffix = uniqueAttempts.length ? ` (${uniqueAttempts.join(' / ')})` : '';
    throw new Error(`Impossible d'acceder a la camera${suffix}`);
  }

  release(stream: MediaStream | null): void {
    stream?.getTracks().forEach(t => t.stop());
  }

  /**
   * Acquires camera, plays in the given video element, fills testResult, then keeps preview
   * for 5s before releasing if onDone callback returns true (idle state).
   */
  async test(video: HTMLVideoElement, okMessage: string, isStillIdle: () => boolean): Promise<void> {
    if (this.testing()) return;
    this.testing.set(true);
    this.testResult.set(null);
    let stream: MediaStream | null = null;
    try {
      stream = await this.acquire();
      video.srcObject = stream;
      await video.play();
      if (video.videoWidth === 0) {
        await new Promise<void>(resolve => {
          const handler = () => { video.removeEventListener('loadedmetadata', handler); resolve(); };
          video.addEventListener('loadedmetadata', handler);
          setTimeout(resolve, 2000);
        });
      }
      const track = stream.getVideoTracks()[0];
      const label = track?.label || 'Camera';
      const resolution = video.videoWidth && video.videoHeight
        ? `${video.videoWidth}×${video.videoHeight}`
        : 'unknown';
      this.testResult.set({ ok: true, message: okMessage, deviceLabel: label, resolution });
      const captured = stream;
      setTimeout(() => {
        if (isStillIdle()) {
          this.release(captured);
          if (video) video.srcObject = null;
        }
        this.testing.set(false);
      }, 5000);
    } catch (err) {
      this.release(stream);
      const msg = err instanceof Error ? err.message : String(err);
      this.testResult.set({ ok: false, message: msg });
      this.testing.set(false);
    }
  }

  dismissTestResult(): void {
    this.testResult.set(null);
  }

  private humanizeMediaError(err: unknown): string {
    if (!(err instanceof DOMException)) {
      return err instanceof Error ? err.message : String(err);
    }

    switch (err.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return "Autorisation refusee. Autorisez l'acces camera dans le navigateur.";
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return 'Aucune camera detectee.';
      case 'NotReadableError':
      case 'TrackStartError':
        return 'Camera indisponible (deja utilisee par une autre application).';
      case 'OverconstrainedError':
      case 'ConstraintNotSatisfiedError':
        return 'Resolution camera non supportee.';
      case 'AbortError':
        return 'Initialisation camera interrompue.';
      default:
        return err.message || `Erreur camera (${err.name})`;
    }
  }
}
