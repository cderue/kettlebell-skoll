import { Component, NO_ERRORS_SCHEMA, computed, inject, signal } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { SessionPreferencesService, SettingsService } from '@demo-workspace-cliwrap/shared-core';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './session-page.component.html',
  styleUrl: './shared.css',
})
export class SessionPageComponent {
  readonly prefs = inject(SessionPreferencesService);
  readonly settings = inject(SettingsService);
  readonly activeSide = signal<'left' | 'auto' | 'right'>('auto');
  readonly kettlebellCount = signal<1 | 2>(1);
  readonly kettlebellKg = signal(24);
  readonly summary = computed(() => `${this.activeSide()} · ${this.kettlebellCount()} KB · ${this.kettlebellKg()} kg`);

  setWeight(value: number): void {
    this.kettlebellKg.set(Math.min(48, Math.max(2, Math.round(value))));
  }
}
