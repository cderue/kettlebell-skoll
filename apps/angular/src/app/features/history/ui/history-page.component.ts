import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toBlob } from 'html-to-image';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { HistoryService } from '../application/history.service';
import { RemoteHistoryService } from '../application/remote-history.service';
import { SessionRecord } from '../domain/session-record';

type HistoryMode = 'local' | 'remote';
export type HistorySortKey = 'date' | 'side' | 'reps' | 'failed' | 'duration' | 'rate' | 'rpm';
export type SortDir = 'asc' | 'desc';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-history-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './history-page.component.html',
  styleUrl: './history-page.component.scss',
})
export class HistoryPageComponent {
  readonly i18n = inject(I18nService);
  readonly historyService = inject(HistoryService);
  readonly remoteService = inject(RemoteHistoryService);

  readonly t = this.i18n.t;
  readonly mode = signal<HistoryMode>('local');
  readonly selectedSession = signal<SessionRecord | null>(null);
  readonly editing = signal(false);
  readonly editReps = signal(0);
  readonly editFailed = signal(0);
  readonly editKbKg = signal<number | null>(null);
  readonly editKbCount = signal<1 | 2>(1);
  readonly chartZoom = signal<'compact' | 'wide'>('compact');
  readonly perMinuteTableExpanded = signal(false);
  readonly exporting = signal(false);
  readonly detailsContent = viewChild<ElementRef<HTMLElement>>('detailsContent');

  readonly perMinuteYTicks = computed(() => {
    const max = this.selectedPerMinuteMax();
    // Round max up to a "nice" tick for readable axis labels.
    const niceMax = niceCeil(max);
    return [1, 0.75, 0.5, 0.25, 0].map(f => ({
      value: Math.round(niceMax * f),
      pct: f * 100,
    }));
  });

  readonly perMinuteYMax = computed(() => niceCeil(this.selectedPerMinuteMax()));
  readonly currentPage = signal(1);
  readonly pageSize = PAGE_SIZE;
  readonly sortKey = signal<HistorySortKey>('date');
  readonly sortDir = signal<SortDir>('desc');

  readonly selectedPerMinuteMax = computed(() => {
    const s = this.selectedSession();
    if (!s?.repsPerMinute?.length) return 1;
    return Math.max(1, ...s.repsPerMinute);
  });

  readonly perMinuteRows = computed(() => {
    const s = this.selectedSession();
    const buckets = s?.repsPerMinute;
    if (!buckets?.length) return [];
    const total = buckets.reduce((acc, n) => acc + n, 0);
    let cumulative = 0;
    return buckets.map((reps, idx) => {
      cumulative += reps;
      const share = total > 0 ? Math.round((reps / total) * 100) : 0;
      return { minute: idx + 1, reps, cumulative, share };
    });
  });

  readonly perMinuteAverage = computed(() => {
    const s = this.selectedSession();
    const buckets = s?.repsPerMinute;
    if (!buckets?.length) return 0;
    const total = buckets.reduce((acc, n) => acc + n, 0);
    return Math.round(total / buckets.length);
  });

  readonly history = computed<SessionRecord[]>(() =>
    this.mode() === 'local' ? this.historyService.history() : this.remoteService.records(),
  );

  readonly sortedHistory = computed<SessionRecord[]>(() => {
    const all = this.history().slice();
    const key = this.sortKey();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    const sideOrder: Record<string, number> = { left: 0, right: 1, auto: 2 };
    const cmp = (a: SessionRecord, b: SessionRecord): number => {
      switch (key) {
        case 'date': return (Date.parse(a.date) - Date.parse(b.date)) * dir;
        case 'side': return ((sideOrder[a.side] ?? 99) - (sideOrder[b.side] ?? 99)) * dir;
        case 'reps': return (a.reps - b.reps) * dir;
        case 'failed': return ((a.failedReps ?? 0) - (b.failedReps ?? 0)) * dir;
        case 'duration': return (a.durationSeconds - b.durationSeconds) * dir;
        case 'rate': return (this.sessionRate(a) - this.sessionRate(b)) * dir;
        case 'rpm': {
          // Push records without rpm stats to the end, regardless of direction.
          const av = a.meanRpm, bv = b.meanRpm;
          if (av === undefined && bv === undefined) return 0;
          if (av === undefined) return 1;
          if (bv === undefined) return -1;
          return (av - bv) * dir;
        }
      }
    };
    return all.sort(cmp);
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.sortedHistory().length / this.pageSize)));

  readonly pagedHistory = computed(() => {
    const all = this.sortedHistory();
    const start = (this.currentPage() - 1) * this.pageSize;
    return all.slice(start, start + this.pageSize);
  });

  readonly pageRangeStart = computed(() =>
    this.sortedHistory().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize + 1,
  );
  readonly pageRangeEnd = computed(() =>
    Math.min(this.sortedHistory().length, this.currentPage() * this.pageSize),
  );

  constructor() {
    // Clamp current page when the underlying history shrinks (e.g. delete or mode switch).
    effect(() => {
      const max = this.totalPages();
      if (this.currentPage() > max) {
        this.currentPage.set(max);
      }
    });
  }
  readonly totalReps = computed(() =>
    this.mode() === 'local' ? this.historyService.totalReps() : this.remoteService.totalReps(),
  );
  readonly totalDurationSeconds = computed(() =>
    this.mode() === 'local'
      ? this.historyService.totalDurationSeconds()
      : this.remoteService.totalDurationSeconds(),
  );
  readonly averageRate = computed(() =>
    this.mode() === 'local' ? this.historyService.averageRate() : this.remoteService.averageRate(),
  );

  readonly remoteStatus = this.remoteService.status;
  readonly remoteError = this.remoteService.errorMessage;

  setMode(mode: HistoryMode): void {
    if (this.mode() === mode) return;
    this.mode.set(mode);
    this.currentPage.set(1);
    if (mode === 'remote' && this.remoteService.status() === 'idle') {
      void this.remoteService.refresh();
    }
  }

  goToPage(page: number): void {
    const clamped = Math.max(1, Math.min(this.totalPages(), Math.floor(page)));
    this.currentPage.set(clamped);
  }
  nextPage(): void { this.goToPage(this.currentPage() + 1); }
  prevPage(): void { this.goToPage(this.currentPage() - 1); }

  toggleSort(key: HistorySortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      // Numeric/date columns default to descending (most recent / highest first);
      // text-like columns default to ascending.
      this.sortDir.set(key === 'side' ? 'asc' : 'desc');
    }
    this.currentPage.set(1);
  }

  sortIcon(key: HistorySortKey): string {
    if (this.sortKey() !== key) return 'fa-sort text-slate-300';
    return this.sortDir() === 'asc' ? 'fa-sort-up text-brand-600' : 'fa-sort-down text-brand-600';
  }

  refreshRemote(): void {
    void this.remoteService.refresh();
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

  deleteSession(id: string): void {
    if (this.mode() !== 'local') return;
    this.historyService.delete(id);
    if (this.selectedSession()?.id === id) {
      this.selectedSession.set(null);
    }
  }

  openDetails(session: SessionRecord): void {
    this.selectedSession.set(session);
    this.editing.set(false);
  }

  closeDetails(): void {
    this.selectedSession.set(null);
    this.editing.set(false);
  }

  startEdit(): void {
    const s = this.selectedSession();
    if (!s || this.mode() !== 'local') return;
    this.editReps.set(s.reps);
    this.editFailed.set(s.failedReps ?? 0);
    this.editKbKg.set(s.kettlebellKg ?? null);
    this.editKbCount.set(s.kettlebellCount ?? 1);
    this.editing.set(true);
  }

  cancelEdit(): void {
    this.editing.set(false);
  }

  saveEdit(): void {
    const s = this.selectedSession();
    if (!s || this.mode() !== 'local') return;
    const reps = Math.max(0, Math.floor(this.editReps()));
    const failedReps = Math.max(0, Math.floor(this.editFailed()));
    const kbKg = this.editKbKg();
    const kettlebellKg = kbKg === null || isNaN(kbKg) ? undefined : Math.max(0, kbKg);
    const kettlebellCount = this.editKbCount();
    this.historyService.update(s.id, { reps, failedReps, kettlebellKg, kettlebellCount });
    const updated = this.historyService.history().find(h => h.id === s.id) ?? null;
    this.selectedSession.set(updated);
    this.editing.set(false);
  }

  formatDateLong(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const locale = this.i18n.lang() === 'en' ? 'en-US' : 'fr-FR';
    return d.toLocaleString(locale, {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  confirmClearHistory(): void {
    if (this.mode() !== 'local') return;
    const msg = this.t().historyConfirmClear;
    if (typeof window !== 'undefined' && window.confirm(msg)) {
      this.historyService.clear();
    }
  }

  toggleChartZoom(): void {
    this.chartZoom.set(this.chartZoom() === 'compact' ? 'wide' : 'compact');
  }

  togglePerMinuteTable(): void {
    this.perMinuteTableExpanded.set(!this.perMinuteTableExpanded());
  }

  async exportImage(): Promise<void> {
    const host = this.detailsContent()?.nativeElement;
    const session = this.selectedSession();
    if (!host || !session || this.exporting()) return;

    this.exporting.set(true);
    try {
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      const pixelRatio = Math.max(2, window.devicePixelRatio || 1);
      const blob = await toBlob(host, {
        backgroundColor: '#ffffff',
        pixelRatio,
        cacheBust: true,
        width: host.scrollWidth,
        height: host.scrollHeight,
        style: { maxHeight: 'none', overflow: 'visible' },
        filter: (node: HTMLElement) =>
          !(node instanceof HTMLElement && node.dataset?.['exportHide'] === ''),
      });

      if (!blob) throw new Error('toBlob returned null');

      const url = URL.createObjectURL(blob);
      const date = session.date.replace(/[:.]/g, '-');
      const filename = `half-snatch-session-${date}.png`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (err) {
      console.error('[history] export image failed', err);
      alert(this.t().historyDetailsExportError ?? 'Export failed');
    } finally {
      this.exporting.set(false);
    }
  }
}

/** Rounds a value up to a "nice" round number for axis display. */
function niceCeil(v: number): number {
  if (v <= 0) return 1;
  if (v <= 5) return 5;
  if (v <= 10) return 10;
  if (v <= 20) return 20;
  if (v <= 50) return Math.ceil(v / 10) * 10;
  if (v <= 100) return Math.ceil(v / 20) * 20;
  return Math.ceil(v / 50) * 50;
}
