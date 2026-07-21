import { Component, NO_ERRORS_SCHEMA, inject } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { ProfileService } from '@demo-workspace-cliwrap/shared-core';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './profile-page.component.html',
  styleUrl: './shared.css',
})
export class ProfilePageComponent {
  readonly profile = inject(ProfileService);
}
