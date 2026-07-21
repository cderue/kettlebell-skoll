import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { Lang } from '../../../shared/domain/lang';
import { SettingsService } from '../application/settings.service';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent {
  readonly i18n = inject(I18nService);
  readonly settings = inject(SettingsService);
  readonly t = this.i18n.t;
  readonly lang = this.i18n.lang;

  setLang(value: Lang): void {
    this.i18n.setLang(value);
  }
  readonly elbowFixationSeconds = this.settings.elbowFixationSeconds;
  readonly elbowAngleMin = this.settings.elbowAngleMin;
  readonly elbowAngleMax = this.settings.elbowAngleMax;
  readonly poseLineThickness = this.settings.poseLineThickness;
  readonly presets = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.5, 2, 3];
  readonly thicknessPresets = [1, 1.5, 2, 3, 4, 6];

  setElbowFixationSeconds(value: string | number): void {
    this.settings.setElbowFixationSeconds(value);
  }

  setElbowAngleMin(value: string | number): void {
    this.settings.setElbowAngleMin(value);
  }

  setElbowAngleMax(value: string | number): void {
    this.settings.setElbowAngleMax(value);
  }

  setPoseLineThickness(value: string | number): void {
    this.settings.setPoseLineThickness(value);
  }

  resetElbowAngleRange(): void {
    this.settings.setElbowAngleMin(165);
    this.settings.setElbowAngleMax(180);
  }
}
