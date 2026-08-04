import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { SettingsService } from '../../settings/application/settings.service';
import { ProfileService } from '../application/profile.service';
import { Gender } from '../domain/profile';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile-page.component.html',
})
export class ProfilePageComponent {
  readonly i18n = inject(I18nService);
  readonly profileService = inject(ProfileService);
  readonly settingsService = inject(SettingsService);
  readonly t = this.i18n.t;
  readonly profile = this.profileService.profile;
  readonly settings = this.settingsService;
  readonly age = this.profileService.age;
  readonly bmi = this.profileService.bmi;
  readonly initials = this.profileService.initials;
  readonly fullName = this.profileService.fullName;

  readonly genders: Gender[] = ['unspecified', 'female', 'male', 'other'];

  setText(field: 'firstName' | 'lastName' | 'email' | 'phone' | 'birthDate' | 'goalTargetDate' | 'goalDescription', value: string): void {
    this.profileService.update({ [field]: value } as any);
  }

  setGender(value: string): void {
    if (this.genders.includes(value as Gender)) {
      this.profileService.update({ gender: value as Gender });
    }
  }

  setNumber(field: 'heightCm' | 'weightKg' | 'bodyFatPct' | 'weeklySessionsTarget' | 'repsPerSessionTarget' | 'weeklyRepsTarget' | 'kettlebellWeightKg', value: string): void {
    if (value === '' || value === null || value === undefined) {
      this.profileService.update({ [field]: null } as any);
      return;
    }
    const n = parseFloat(value);
    if (!isFinite(n)) return;
    this.profileService.update({ [field]: n } as any);
  }

  genderLabel(g: Gender): string {
    const tr = this.t();
    switch (g) {
      case 'female': return tr.profileGenderFemale;
      case 'male': return tr.profileGenderMale;
      case 'other': return tr.profileGenderOther;
      default: return tr.profileGenderUnspecified;
    }
  }
}
