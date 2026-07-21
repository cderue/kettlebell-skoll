import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ProfileRepository } from '../infrastructure/profile.repository';
import { UserProfile, computeAge, computeBmi } from '../domain/profile';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly repo = inject(ProfileRepository);
  private readonly initial = this.repo.load();

  readonly profile = signal<UserProfile>(this.initial);

  readonly fullName = computed(() => {
    const p = this.profile();
    return `${p.firstName} ${p.lastName}`.trim();
  });

  readonly initials = computed(() => {
    const p = this.profile();
    const fi = (p.firstName.trim()[0] ?? '').toUpperCase();
    const li = (p.lastName.trim()[0] ?? '').toUpperCase();
    const out = `${fi}${li}`;
    return out || '';
  });

  readonly age = computed(() => computeAge(this.profile().birthDate));
  readonly bmi = computed(() => computeBmi(this.profile().weightKg, this.profile().heightCm));

  constructor() {
    effect(() => {
      this.repo.save(this.profile());
    });
  }

  update(patch: Partial<UserProfile>): void {
    this.profile.update(current => ({ ...current, ...patch }));
  }

  reset(): void {
    this.profile.set(this.repo.load());
  }
}
