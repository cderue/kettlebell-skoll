import { Injectable } from '@angular/core';

/**
 * Lightweight infrastructure adapter that plays short audible cues using the Web Audio API.
 * No external assets required.
 */
@Injectable({ providedIn: 'root' })
export class AudioCueService {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return null;
      try { this.ctx = new Ctor(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Short, bright upward "ping" (sine) the moment the elbow reaches the locked-out angle. */
  playLockoutCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 880, 0.08, 0.12, 'sine');
    this.tone(ctx, now + 0.09, 1320, 0.08, 0.10, 'sine');
  }

  /** Long, buzzy low "honk" (square) marking the end of the configured elbow-lockout hold. */
  playLockoutEndCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 220, 0.45, 0.08, 'square');
  }

  /**
   * Two-note ping fired when a player scores a rep in the Games race.
   * Player 1 is bright (B5 → E6), player 2 is warm (C5 → G5) so the two
   * sides are aurally distinguishable.
   */
  playPlayerScoreCue(player: 1 | 2): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const f1 = player === 1 ? 988 : 523;
    const f2 = player === 1 ? 1319 : 784;
    this.tone(ctx, now, f1, 0.07, 0.10, 'triangle');
    this.tone(ctx, now + 0.08, f2, 0.10, 0.09, 'triangle');
  }

  /** Short triumphant arpeggio played when one player reaches the win threshold. */
  playGameWinCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now,        523, 0.12, 0.10, 'sine'); // C5
    this.tone(ctx, now + 0.13, 659, 0.12, 0.10, 'sine'); // E5
    this.tone(ctx, now + 0.26, 784, 0.12, 0.10, 'sine'); // G5
    this.tone(ctx, now + 0.39, 1047, 0.30, 0.12, 'sine'); // C6
  }

  private tone(
    ctx: AudioContext,
    startAt: number,
    frequency: number,
    duration: number,
    peakGain: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0, startAt);
    gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  private beep(ctx: AudioContext, startAt: number, frequency: number, duration: number, peakGain: number): void {
    this.tone(ctx, startAt, frequency, duration, peakGain, 'sine');
  }
}
