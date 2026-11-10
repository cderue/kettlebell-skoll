import { Component, NO_ERRORS_SCHEMA, computed, inject } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { Router } from '@angular/router';
import { HistoryService, ProfileService, SessionPreferencesService } from '@demo-workspace-cliwrap/shared-core';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './home-page.component.html',
  styleUrl: './shared.css',
})
export class HomePageComponent {
  readonly history = inject(HistoryService);
  readonly profile = inject(ProfileService);
  readonly prefs = inject(SessionPreferencesService);
  private readonly router = inject(Router);

  readonly greeting = computed(() => {
    const first = this.profile.profile().firstName.trim();
    return first ? `Bonjour ${first}` : 'Bonjour';
  });

  go(path: string): void {
    void this.router.navigateByUrl(path);
  }
}
