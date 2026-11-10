import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { HistoryService } from '../../history/application/history.service';
import { LiveSessionService } from '../../session/application/live-session.service';
import { SessionRecord } from '../../history/domain/session-record';
import { AnalyticsService } from '../application/analytics.service';

@Component({
  selector: 'app-analysis-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './analysis-page.component.html',
  styleUrl: './analysis-page.component.scss',
})
export class AnalysisPageComponent {
  readonly i18n = inject(I18nService);
  readonly analytics = inject(AnalyticsService);
  readonly historyService = inject(HistoryService);
  readonly session = inject(LiveSessionService);

  readonly t = this.i18n.t;
  readonly Math = Math;
  readonly history = this.historyService.history;

  readonly thisWeekStats = this.analytics.thisWeekStats;
  readonly lastWeekStats = this.analytics.lastWeekStats;
  readonly trendPath = this.analytics.trendPath;
  readonly handBalance = this.analytics.handBalance;
  readonly heatmapData = this.analytics.heatmapData;
  readonly currentStreak = this.analytics.currentStreak;
  readonly bestSession = this.analytics.bestSession;

  readonly goalRate = computed(() => this.analytics.goalRate(this.session.goal()));

  pctDelta(now: number, prev: number): number {
    return this.analytics.pctDelta(now, prev);
  }

  heatmapColor(intensity: number): string {
    return this.analytics.heatmapColor(intensity);
  }

  formatDate(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const locale = this.i18n.lang() === 'en' ? 'en-US' : 'fr-FR';
    return d.toLocaleString(locale, {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
  }

  formatDuration(seconds: number): string {
    const safe = Math.max(0, Math.floor(seconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  sessionRate(s: SessionRecord): number {
    return this.historyService.sessionRate(s);
  }
}
