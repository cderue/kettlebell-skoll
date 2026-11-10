import { Component, NO_ERRORS_SCHEMA, inject } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { SettingsService } from '@demo-workspace-cliwrap/shared-core';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './settings-page.component.html',
  styleUrl: './shared.css',
})
export class SettingsPageComponent {
  readonly settings = inject(SettingsService);
}
