import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { CommonModule, NgStyle } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { I18nService } from '../../shared/i18n/i18n.service';
import { Lang } from '../../shared/domain/lang';
import { ExerciseType } from '../../shared/domain/exercise-type';
import { LiveSessionService } from '../../features/session/application/live-session.service';
import { CameraService } from '../../features/session/application/camera.service';
import { HistoryService } from '../../features/history/application/history.service';
import { ProfileService } from '../../features/profile/application/profile.service';

// Mobile header redesign - v2
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, NgStyle, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly session = inject(LiveSessionService);
  readonly cameraService = inject(CameraService);
  readonly historyService = inject(HistoryService);
  readonly profileService = inject(ProfileService);
  readonly currentYear = new Date().getFullYear();
  readonly Math = Math;

  maxBucket(arr: number[]): number {
    return arr.length ? Math.max(...arr) : 1;
  }

  readonly t = this.i18n.t;
  readonly lang = this.i18n.lang;
  readonly navCollapsed = signal(false);
  readonly profileMenuOpen = signal(false);
  readonly historyPanelOpen = signal(false);
  readonly drawerOpen = signal(false);
  readonly workoutsOpen = signal(true);
  readonly toolsOpen = signal(true);

  readonly isDesktop = signal(typeof window !== 'undefined' && window.innerWidth >= 1);

  @HostListener('window:resize')
  onResize(): void { this.isDesktop.set(typeof window !== 'undefined' && window.innerWidth >= 1); }

  toggleWorkouts(): void { this.workoutsOpen.update(v => !v); }
  toggleTools(): void { this.toolsOpen.update(v => !v); }
  toggleDrawer(): void { this.drawerOpen.update(v => !v); }
  closeDrawer(): void { this.drawerOpen.set(false); }
  readonly profileInitials = this.profileService.initials;
  readonly profileFullName = this.profileService.fullName;

  readonly currentUrl = signal<string>(this.router.url);
  readonly isSession = computed(() => this.currentUrl().startsWith('/session') || this.currentUrl() === '/' || this.currentUrl() === '');

  readonly TIMER_PRESETS_SECONDS = this.session.TIMER_PRESETS_SECONDS;

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.currentUrl.set(e.urlAfterRedirects));
  }

  toggleNav(): void {
    this.navCollapsed.update(v => !v);
  }

  toggleProfileMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.profileMenuOpen.update(v => !v);
  }

  closeProfileMenu(): void {
    this.profileMenuOpen.set(false);
  }

  toggleHistoryPanel(event: MouseEvent): void {
    event.stopPropagation();
    this.historyPanelOpen.update(v => !v);
  }

  closeHistoryPanel(): void {
    this.historyPanelOpen.set(false);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.profileMenuOpen()) this.profileMenuOpen.set(false);
    if (this.historyPanelOpen()) this.historyPanelOpen.set(false);
  }

  setLang(lang: Lang): void {
    this.i18n.setLang(lang);
  }

  selectExercise(value: string): void {
    if (value === 'half-snatch' || value === 'swing') {
      this.session.selectExercise(value as ExerciseType);
    }
  }

  // Perf sidebar helpers (only rendered when on /session)
  buildSparklinePath(values: number[], width: number, height: number): string {
    if (!values.length) return '';
    const max = Math.max(1, ...values);
    const step = width / Math.max(1, values.length - 1);
    return values
      .map((v, i) => {
        const x = i * step;
        const y = height - (v / max) * height;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  buildSparklineArea(values: number[], width: number, height: number): string {
    const line = this.buildSparklinePath(values, width, height);
    if (!line) return '';
    return `${line} L${width.toFixed(1)},${height.toFixed(1)} L0,${height.toFixed(1)} Z`;
  }

  formatDuration(totalSeconds: number): string {
    return this.session.formatTime(totalSeconds);
  }

  setDurationMode(mode: 'elapsed' | 'timer'): void {
    this.session.setDurationMode(mode);
  }

  setTimerTotal(seconds: number): void {
    this.session.setTimerTotal(seconds);
  }

  setTimerFromMinutes(value: string | number): void {
    this.session.setTimerFromMinutes(value);
  }

  headerResetSession(): void {
    this.session.resetSession();
  }

  headerTogglePause(): void {
    this.session.togglePause();
  }

  headerStopSession(): void {
    this.session.requestStop();
  }

  headerStartSession(): void {
    this.session.requestStart();
  }

  clearHistory(): void {
    this.historyService.clear();
  }
}
