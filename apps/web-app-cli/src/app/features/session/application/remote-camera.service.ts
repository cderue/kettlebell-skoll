import { Injectable, computed, signal } from '@angular/core';
import type PeerType from 'peerjs';
import type { MediaConnection } from 'peerjs';

/**
 * ICE servers for WebRTC traversal. Google STUN + Open Relay Project public
 * TURN. Open Relay is free and works for occasional demo / dev use; for
 * production you should swap in a paid TURN provider (Twilio, Cloudflare,
 * Metered, …) since the free relay has bandwidth limits and is occasionally
 * rate-limited.
 */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
];

export type RemoteCameraStatus = 'idle' | 'waiting' | 'connecting' | 'connected' | 'error';

@Injectable({ providedIn: 'root' })
export class RemoteCameraService {
  readonly status = signal<RemoteCameraStatus>('idle');
  readonly peerId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  /** URL the remote device should open to send its camera to this host. */
  readonly remoteUrl = computed<string | null>(() => {
    const id = this.peerId();
    if (!id || typeof window === 'undefined') return null;
    return `${window.location.origin}/remote/${id}`;
  });

  private peer: PeerType | null = null;
  private call: MediaConnection | null = null;
  private currentStream: MediaStream | null = null;

  /**
   * Host side. Opens a PeerJS peer, advertises a fresh peerId, and waits
   * for an incoming call carrying a video stream. The returned promise
   * resolves with the first MediaStream received from the remote.
   */
  async startHosting(): Promise<MediaStream> {
    this.disposeInternal();
    this.status.set('waiting');
    this.errorMessage.set(null);

    const { default: Peer } = await import('peerjs');
    const id = this.generatePeerId();
    this.peer = new Peer(id, { config: { iceServers: ICE_SERVERS } });

    return new Promise<MediaStream>((resolve, reject) => {
      const peer = this.peer!;
      peer.on('open', openId => this.peerId.set(openId));
      peer.on('error', err => {
        this.errorMessage.set(err.message ?? String(err));
        this.status.set('error');
        reject(err);
      });
      peer.on('call', (incoming: MediaConnection) => {
        this.status.set('connecting');
        this.call = incoming;
        // Answer with no media — we only consume the remote video.
        incoming.answer();
        incoming.on('stream', (stream: MediaStream) => {
          if (this.currentStream) return;
          this.currentStream = stream;
          this.status.set('connected');
          resolve(stream);
        });
        incoming.on('close', () => {
          if (this.status() === 'connected') this.status.set('idle');
          this.currentStream = null;
        });
        incoming.on('error', err => {
          this.errorMessage.set(err.message ?? String(err));
          this.status.set('error');
        });
      });
    });
  }

  /**
   * Remote (sender) side. Dials the host's peerId and pushes the given
   * MediaStream over the PeerJS media channel. Resolves once the call
   * signals it is open.
   */
  async sendStreamTo(hostId: string, stream: MediaStream): Promise<void> {
    this.disposeInternal();
    this.status.set('connecting');
    this.errorMessage.set(null);

    const { default: Peer } = await import('peerjs');
    this.peer = new Peer({ config: { iceServers: ICE_SERVERS } });
    this.currentStream = stream;

    return new Promise<void>((resolve, reject) => {
      const peer = this.peer!;
      const settle = () => {
        if (this.status() === 'connecting') {
          this.status.set('connected');
          resolve();
        }
      };
      peer.on('open', () => {
        const outgoing = peer.call(hostId, stream);
        this.call = outgoing;
        outgoing.on('stream', () => settle());
        outgoing.on('close', () => {
          if (this.status() === 'connected') this.status.set('idle');
        });
        outgoing.on('error', err => {
          this.errorMessage.set(err.message ?? String(err));
          this.status.set('error');
          reject(err);
        });
        // PeerJS doesn't always fire 'stream' on the caller side when the
        // host answers without media — fall back to a timer so the UI
        // doesn't stay stuck on "connecting" forever.
        setTimeout(settle, 2500);
      });
      peer.on('error', err => {
        this.errorMessage.set(err.message ?? String(err));
        this.status.set('error');
        reject(err);
      });
    });
  }

  /** Tear down peer + active call. Safe to call multiple times. */
  stop(): void {
    this.disposeInternal();
    this.status.set('idle');
    this.peerId.set(null);
    this.errorMessage.set(null);
  }

  private disposeInternal(): void {
    try { this.call?.close(); } catch { /* noop */ }
    try { this.peer?.destroy(); } catch { /* noop */ }
    this.call = null;
    this.peer = null;
    this.currentStream = null;
  }

  private generatePeerId(): string {
    const rand = Math.random().toString(36).slice(2, 10);
    return `kbhsc-${rand}`;
  }
}
