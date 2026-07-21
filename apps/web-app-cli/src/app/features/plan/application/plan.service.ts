import { Injectable, computed, inject, signal } from '@angular/core';
import { LiveSessionService } from '../../session/application/live-session.service';
import { DAYS_OF_WEEK, DayOfWeek, PlannedSession, jsDayToDayOfWeek } from '../domain/planned-session';
import { PlanRepository } from '../infrastructure/plan.repository';

@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly repo = inject(PlanRepository);
  private readonly liveSession = inject(LiveSessionService);

  readonly sessions = signal<PlannedSession[]>(this.repo.load());

  readonly today = jsDayToDayOfWeek(new Date().getDay());

  readonly byDay = computed(() => {
    const map = new Map<DayOfWeek, PlannedSession[]>();
    for (const day of DAYS_OF_WEEK) map.set(day, []);
    for (const session of this.sessions()) {
      map.get(session.dayOfWeek)?.push(session);
    }
    return map;
  });

  sessionsForDay(day: DayOfWeek): PlannedSession[] {
    return this.byDay().get(day) ?? [];
  }

  upsert(session: PlannedSession): void {
    const list = this.sessions();
    const idx = list.findIndex(s => s.id === session.id);
    const updated = idx >= 0
      ? list.map(s => (s.id === session.id ? session : s))
      : [...list, session];
    this.sessions.set(updated);
    this.repo.save(updated);
  }

  remove(id: string): void {
    const updated = this.sessions().filter(s => s.id !== id);
    this.sessions.set(updated);
    this.repo.save(updated);
  }

  /** Pushes a planned session's format/parameters into the live session settings
   * so the setup screen (and a subsequent start) reflects the planned workout. */
  applyToLiveSession(session: PlannedSession): void {
    this.liveSession.selectSessionFormat(session.format);
    this.liveSession.setAmrapMinutes(session.amrapMinutes);
    this.liveSession.setEmomMinutes(session.emomMinutes);
    this.liveSession.setEmomWorkSeconds(session.emomWorkSeconds);
    this.liveSession.setForTimeTimeCapMinutes(session.forTimeTimeCapMinutes);
    this.liveSession.setForTimeTargetReps(session.forTimeTargetReps);
    this.liveSession.setTabataRounds(session.tabataRounds);
    this.liveSession.setTabataWorkSeconds(session.tabataWorkSeconds);
    this.liveSession.setTabataRestSeconds(session.tabataRestSeconds);
  }
}
