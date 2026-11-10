import { Component, NO_ERRORS_SCHEMA, OnDestroy, computed, inject, signal } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import {
  ActiveSide,
  HistoryService,
  ProfileService,
  SessionPreferencesService,
  SessionRecord,
  SettingsService,
} from '@demo-workspace-cliwrap/shared-core';
import { Router } from '@angular/router';

type SessionStatus = 'ready' | 'running' | 'paused' | 'finished';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './session-page.component.html',
  styleUrl: './shared.css',
})
export class SessionPageComponent implements OnDestroy {
  readonly prefs = inject(SessionPreferencesService);
  readonly settings = inject(SettingsService);
  readonly history = inject(HistoryService);
  readonly profile = inject(ProfileService);
  private readonly router = inject(Router);
  readonly activeSide = signal<'left' | 'auto' | 'right'>('auto');
  readonly kettlebellCount = signal<1 | 2>(1);
  readonly kettlebellKg = signal(this.profile.profile().kettlebellWeightKg ?? 24);
  readonly status = signal<SessionStatus>('ready');
  readonly reps = signal(0);
  readonly elapsedSeconds = signal(0);
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private saved = false;

  readonly summary = computed(() => `${this.activeSide()} · ${this.kettlebellCount()} KB · ${this.kettlebellKg()} kg`);
  readonly targetSeconds = computed(() => {
    switch (this.prefs.sessionFormat()) {
      case 'emom': return Math.max(1, this.prefs.emomMinutes() * 60);
      case 'for-time': return Math.max(1, this.prefs.forTimeTimeCapMinutes() * 60);
      case 'tabata': return Math.max(1, this.prefs.tabataRounds() * (this.prefs.tabataWorkSeconds() + this.prefs.tabataRestSeconds()));
      default: return Math.max(1, this.prefs.amrapMinutes() * 60);
    }
  });
  readonly prescription = computed(() => {
    switch (this.prefs.sessionFormat()) {
      case 'emom': return `${this.prefs.emomMinutes()} min · ${this.prefs.emomWorkSeconds()} s work/min`;
      case 'for-time': return `${this.prefs.forTimeTargetReps()} reps · ${this.prefs.forTimeTimeCapMinutes()} min cap`;
      case 'tabata': return `${this.prefs.tabataRounds()} rounds · ${this.prefs.tabataWorkSeconds()} s work / ${this.prefs.tabataRestSeconds()} s rest`;
      default: return `${this.prefs.amrapMinutes()} min AMRAP`;
    }
  });
  readonly remainingSeconds = computed(() => Math.max(0, this.targetSeconds() - this.elapsedSeconds()));
  readonly intervalLabel = computed(() => {
    const elapsed = this.elapsedSeconds();
    if (this.prefs.sessionFormat() === 'emom') {
      return `Minute ${Math.min(this.prefs.emomMinutes(), Math.floor(elapsed / 60) + 1)} · ${elapsed % 60 < this.prefs.emomWorkSeconds() ? 'Work' : 'Rest'}`;
    }
    if (this.prefs.sessionFormat() === 'tabata') {
      const cycleSeconds = Math.max(1, this.prefs.tabataWorkSeconds() + this.prefs.tabataRestSeconds());
      const secondsIntoCycle = elapsed % cycleSeconds;
      const phase = secondsIntoCycle < this.prefs.tabataWorkSeconds() ? 'Work' : 'Rest';
      const round = Math.min(this.prefs.tabataRounds(), Math.floor(elapsed / cycleSeconds) + 1);
      return `Round ${round}/${this.prefs.tabataRounds()} · ${phase}`;
    }
    return this.prefs.sessionFormat() === 'for-time' ? 'For time' : 'AMRAP';
  });
  readonly intervalRemainingSeconds = computed(() => {
    const elapsed = this.elapsedSeconds();
    if (this.prefs.sessionFormat() === 'emom') {
      const secondsIntoMinute = elapsed % 60;
      const phaseDuration = secondsIntoMinute < this.prefs.emomWorkSeconds() ? this.prefs.emomWorkSeconds() : 60;
      return Math.max(0, phaseDuration - secondsIntoMinute);
    }
    if (this.prefs.sessionFormat() === 'tabata') {
      const workSeconds = this.prefs.tabataWorkSeconds();
      const cycleSeconds = Math.max(1, workSeconds + this.prefs.tabataRestSeconds());
      const secondsIntoCycle = elapsed % cycleSeconds;
      const phaseDuration = secondsIntoCycle < workSeconds ? workSeconds : cycleSeconds;
      return Math.max(0, phaseDuration - secondsIntoCycle);
    }
    return this.remainingSeconds();
  });

  ngOnDestroy(): void {
    if (this.status() === 'running' || this.status() === 'paused') {
      this.finishSession();
    } else {
      this.clearInterval();
    }
  }

  setWeight(value: number): void {
    this.kettlebellKg.set(Math.min(48, Math.max(2, Math.round(value))));
  }

  startSession(): void {
    if (this.status() === 'running' || this.status() === 'finished') return;
    if (this.status() === 'ready') {
      this.elapsedSeconds.set(0);
      this.reps.set(0);
      this.saved = false;
    }
    this.startedAt = Date.now() - this.elapsedSeconds() * 1000;
    this.status.set('running');
    this.updateElapsed();
    if (this.status() === 'running') {
      this.intervalId = setInterval(() => this.updateElapsed(), 1000);
    }
  }

  pauseSession(): void {
    this.updateElapsed();
    if (this.status() !== 'running') return;
    this.clearInterval();
    this.status.set('paused');
  }

  addRep(): void {
    if (this.status() !== 'running') return;
    this.reps.update(value => value + 1);
    if (this.prefs.sessionFormat() === 'for-time' && this.reps() >= this.prefs.forTimeTargetReps()) {
      this.finishSession();
    }
  }

  removeRep(): void {
    if (this.status() === 'running' && this.reps() > 0) {
      this.reps.update(value => value - 1);
    }
  }

  finishSession(): void {
    if (this.status() !== 'running' && this.status() !== 'paused') return;
    if (this.status() === 'running') {
      const elapsed = Math.floor((Date.now() - this.startedAt) / 1000);
      this.elapsedSeconds.set(Math.min(elapsed, this.targetSeconds()));
    }
    this.clearInterval();
    this.status.set('finished');
    if (this.saved) return;

    const record: SessionRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toISOString(),
      reps: this.reps(),
      failedReps: 0,
      durationSeconds: this.elapsedSeconds(),
      side: this.activeSide() as ActiveSide,
      kettlebellKg: this.kettlebellKg(),
      kettlebellCount: this.kettlebellCount(),
    };
    this.history.add(record);
    this.saved = true;
  }

  startNewSession(): void {
    this.clearInterval();
    this.status.set('ready');
    this.elapsedSeconds.set(0);
    this.reps.set(0);
    this.saved = false;
  }

  openHistory(): void {
    void this.router.navigateByUrl('/history');
  }

  formatDuration(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  private updateElapsed(): void {
    if (this.status() !== 'running') return;
    const elapsed = Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
    this.elapsedSeconds.set(Math.min(elapsed, this.targetSeconds()));
    if (elapsed >= this.targetSeconds()) this.finishSession();
  }

  private clearInterval(): void {
    if (this.intervalId === null) return;
    clearInterval(this.intervalId);
    this.intervalId = null;
  }
}
