import { Injectable, computed, inject } from '@angular/core';
import { HistoryService } from '../../history/application/history.service';
import { SessionRecord } from '../../history/domain/session-record';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly historyService = inject(HistoryService);

  readonly thisWeekStats = computed(() => this.weekStats(0));
  readonly lastWeekStats = computed(() => this.weekStats(1));

  readonly trendData = computed(() => {
    return [...this.historyService.history()]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-14);
  });

  readonly trendPath = computed(() => {
    const data = this.trendData();
    const w = 600, h = 160, pad = 8;
    if (data.length === 0) {
      return { line: '', area: '', points: [] as number[][], max: 0 };
    }
    const max = Math.max(...data.map(s => s.reps), 1);
    const stepX = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;
    const pts = data.map((s, i) => {
      const x = pad + i * stepX;
      const y = h - pad - (s.reps / max) * (h - pad * 2);
      return [x, y];
    });
    const line = pts.map((p, i) => (i === 0 ? `M ${p[0]} ${p[1]}` : `L ${p[0]} ${p[1]}`)).join(' ');
    const area = `${line} L ${pts[pts.length - 1][0]} ${h} L ${pts[0][0]} ${h} Z`;
    return { line, area, points: pts, max };
  });

  readonly handBalance = computed(() => {
    const totals = { left: 0, right: 0, auto: 0 };
    this.historyService.history().forEach(s => { totals[s.side] += s.reps; });
    const total = totals.left + totals.right + totals.auto;
    return { ...totals, total };
  });

  readonly heatmapData = computed(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = this.weekStart(today);
    start.setDate(start.getDate() - 11 * 7);
    const dayMap = new Map<string, number>();
    this.historyService.history().forEach(s => {
      const d = new Date(s.date);
      d.setHours(0, 0, 0, 0);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, (dayMap.get(key) ?? 0) + s.reps);
    });
    const max = Math.max(1, ...Array.from(dayMap.values()));
    const weeks: { date: Date; reps: number; intensity: number }[][] = [];
    for (let w = 0; w < 12; w++) {
      const week: { date: Date; reps: number; intensity: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(start);
        day.setDate(start.getDate() + w * 7 + d);
        const reps = dayMap.get(day.toISOString().slice(0, 10)) ?? 0;
        week.push({ date: day, reps, intensity: reps > 0 ? Math.min(1, reps / max) : 0 });
      }
      weeks.push(week);
    }
    return weeks;
  });

  readonly currentStreak = computed(() => {
    const history = this.historyService.history();
    if (history.length === 0) return 0;
    const days = new Set(history.map(s => {
      const d = new Date(s.date);
      d.setHours(0, 0, 0, 0);
      return d.toISOString().slice(0, 10);
    }));
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!days.has(cursor.toISOString().slice(0, 10))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (days.has(cursor.toISOString().slice(0, 10))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  });

  readonly bestSession = computed<SessionRecord | null>(() => {
    const history = this.historyService.history();
    if (history.length === 0) return null;
    return history.reduce((best, s) => s.reps > best.reps ? s : best, history[0]);
  });

  goalRate(goal: number): number {
    const h = this.historyService.history();
    if (h.length === 0) return 0;
    const reached = h.filter(s => s.reps >= goal).length;
    return Math.round((reached / h.length) * 100);
  }

  pctDelta(now: number, prev: number): number {
    if (prev === 0) return now > 0 ? 100 : 0;
    return Math.round(((now - prev) / prev) * 100);
  }

  heatmapColor(intensity: number): string {
    if (intensity === 0) return '#e2e8f0';
    if (intensity < 0.25) return '#bfdbfe';
    if (intensity < 0.5) return '#60a5fa';
    if (intensity < 0.75) return '#2563eb';
    return '#1e40ff';
  }

  private weekStart(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    const day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day);
    return x;
  }

  private weekStats(weeksAgo: number) {
    const start = this.weekStart(new Date());
    start.setDate(start.getDate() - weeksAgo * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const sessions = this.historyService.history().filter(s => {
      const d = new Date(s.date);
      return d >= start && d < end;
    });
    const reps = sessions.reduce((sum, s) => sum + s.reps, 0);
    const seconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    const rate = seconds > 0 ? Math.round((reps / seconds) * 600) / 10 : 0;
    return { count: sessions.length, reps, seconds, rate };
  }
}
