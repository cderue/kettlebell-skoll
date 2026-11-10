import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { SessionFormat } from '../../session/application/live-session.service';
import {
  DAYS_OF_WEEK,
  DEFAULT_PLANNED_SESSION,
  DayOfWeek,
  PlannedSession,
} from '../domain/planned-session';
import { PlanService } from '../application/plan.service';

@Component({
  selector: 'app-plan-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './plan-page.component.html',
  styleUrl: './plan-page.component.scss',
})
export class PlanPageComponent {
  readonly i18n = inject(I18nService);
  readonly plan = inject(PlanService);
  private readonly router = inject(Router);

  readonly t = this.i18n.t;
  readonly days = DAYS_OF_WEEK;
  readonly today = this.plan.today;
  readonly sessionFormats: SessionFormat[] = ['amrap', 'emom', 'for-time', 'tabata'];

  /** null = modal closed, otherwise the id of the session being edited or 'new' for a fresh one. */
  readonly editingId = signal<string | null>(null);
  readonly duplicateSource = signal<PlannedSession | null>(null);
  readonly duplicateTargets = signal<DayOfWeek[]>([]);

  readonly draftDay = signal<DayOfWeek>(0);
  readonly draftFormat = signal<SessionFormat>(DEFAULT_PLANNED_SESSION.format);
  readonly draftAmrapMinutes = signal(DEFAULT_PLANNED_SESSION.amrapMinutes);
  readonly draftEmomMinutes = signal(DEFAULT_PLANNED_SESSION.emomMinutes);
  readonly draftEmomWorkSeconds = signal(DEFAULT_PLANNED_SESSION.emomWorkSeconds);
  readonly draftForTimeTimeCapMinutes = signal(DEFAULT_PLANNED_SESSION.forTimeTimeCapMinutes);
  readonly draftForTimeTargetReps = signal(DEFAULT_PLANNED_SESSION.forTimeTargetReps);
  readonly draftTabataRounds = signal(DEFAULT_PLANNED_SESSION.tabataRounds);
  readonly draftTabataWorkSeconds = signal(DEFAULT_PLANNED_SESSION.tabataWorkSeconds);
  readonly draftTabataRestSeconds = signal(DEFAULT_PLANNED_SESSION.tabataRestSeconds);
  readonly draftNote = signal(DEFAULT_PLANNED_SESSION.note);

  sessionsForDay(day: DayOfWeek): PlannedSession[] {
    return this.plan.sessionsForDay(day);
  }

  todaySessions(): PlannedSession[] {
    return this.plan.sessionsForDay(this.today);
  }

  formatLabel(format: SessionFormat): string {
    return this.t().sessionFormats[format];
  }

  summaryFor(session: PlannedSession): string {
    const minUnit = this.t().sessionFormatMinutesUnit;
    const secUnit = this.t().sessionFormatSecondsUnit;
    switch (session.format) {
      case 'emom':
        return `${session.emomMinutes} ${minUnit} · ${session.emomWorkSeconds}${secUnit} work/min`;
      case 'for-time':
        return `${session.forTimeTargetReps} reps · cap ${session.forTimeTimeCapMinutes} ${minUnit}`;
      case 'tabata':
        return `${session.tabataRounds} rounds · ${session.tabataWorkSeconds}${secUnit}/${session.tabataRestSeconds}${secUnit}`;
      case 'amrap':
      default:
        return `${session.amrapMinutes} ${minUnit} AMRAP`;
    }
  }

  openNew(day: DayOfWeek): void {
    this.draftDay.set(day);
    this.draftFormat.set(DEFAULT_PLANNED_SESSION.format);
    this.draftAmrapMinutes.set(DEFAULT_PLANNED_SESSION.amrapMinutes);
    this.draftEmomMinutes.set(DEFAULT_PLANNED_SESSION.emomMinutes);
    this.draftEmomWorkSeconds.set(DEFAULT_PLANNED_SESSION.emomWorkSeconds);
    this.draftForTimeTimeCapMinutes.set(DEFAULT_PLANNED_SESSION.forTimeTimeCapMinutes);
    this.draftForTimeTargetReps.set(DEFAULT_PLANNED_SESSION.forTimeTargetReps);
    this.draftTabataRounds.set(DEFAULT_PLANNED_SESSION.tabataRounds);
    this.draftTabataWorkSeconds.set(DEFAULT_PLANNED_SESSION.tabataWorkSeconds);
    this.draftTabataRestSeconds.set(DEFAULT_PLANNED_SESSION.tabataRestSeconds);
    this.draftNote.set(DEFAULT_PLANNED_SESSION.note);
    this.editingId.set('new');
  }

  openEdit(session: PlannedSession): void {
    this.draftDay.set(session.dayOfWeek);
    this.draftFormat.set(session.format);
    this.draftAmrapMinutes.set(session.amrapMinutes);
    this.draftEmomMinutes.set(session.emomMinutes);
    this.draftEmomWorkSeconds.set(session.emomWorkSeconds);
    this.draftForTimeTimeCapMinutes.set(session.forTimeTimeCapMinutes);
    this.draftForTimeTargetReps.set(session.forTimeTargetReps);
    this.draftTabataRounds.set(session.tabataRounds);
    this.draftTabataWorkSeconds.set(session.tabataWorkSeconds);
    this.draftTabataRestSeconds.set(session.tabataRestSeconds);
    this.draftNote.set(session.note);
    this.editingId.set(session.id);
  }

  closeModal(): void {
    this.editingId.set(null);
  }

  openDuplicate(session: PlannedSession): void {
    this.duplicateSource.set(session);
    const nextDay = ((session.dayOfWeek + 1) % 7) as DayOfWeek;
    this.duplicateTargets.set([nextDay]);
  }

  closeDuplicateModal(): void {
    this.duplicateSource.set(null);
    this.duplicateTargets.set([]);
  }

  toggleDuplicateDay(day: DayOfWeek): void {
    const source = this.duplicateSource();
    if (!source || source.dayOfWeek === day) return;
    const selected = this.duplicateTargets();
    if (selected.includes(day)) {
      this.duplicateTargets.set(selected.filter(d => d !== day));
    } else {
      this.duplicateTargets.set([...selected, day]);
    }
  }

  duplicate(): void {
    const source = this.duplicateSource();
    if (!source) return;
    const targets = this.duplicateTargets();
    if (!targets.length) return;
    for (const day of targets) {
      const clone: PlannedSession = {
        ...source,
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        dayOfWeek: day,
      };
      this.plan.upsert(clone);
    }
    this.closeDuplicateModal();
  }

  save(): void {
    const id = this.editingId();
    if (!id) return;
    const session: PlannedSession = {
      id: id === 'new' ? `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` : id,
      dayOfWeek: this.draftDay(),
      format: this.draftFormat(),
      amrapMinutes: this.draftAmrapMinutes(),
      emomMinutes: this.draftEmomMinutes(),
      emomWorkSeconds: this.draftEmomWorkSeconds(),
      forTimeTimeCapMinutes: this.draftForTimeTimeCapMinutes(),
      forTimeTargetReps: this.draftForTimeTargetReps(),
      tabataRounds: this.draftTabataRounds(),
      tabataWorkSeconds: this.draftTabataWorkSeconds(),
      tabataRestSeconds: this.draftTabataRestSeconds(),
      note: this.draftNote().trim(),
    };
    this.plan.upsert(session);
    this.closeModal();
  }

  remove(id: string): void {
    const msg = this.t().planDeleteConfirm;
    if (typeof window !== 'undefined' && window.confirm(msg)) {
      this.plan.remove(id);
    }
  }

  start(session: PlannedSession): void {
    this.plan.applyToLiveSession(session);
    void this.router.navigate(['/session']);
  }

  toNumber(value: unknown): number {
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    return isFinite(n) ? n : 0;
  }
}
