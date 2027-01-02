import { Component, DestroyRef, NO_ERRORS_SCHEMA, computed, inject, signal } from '@angular/core';
import { NativeScriptRouterModule } from '@nativescript/angular';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NativeScriptRouterModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly currentPath = signal(this.router.url);
  readonly pageTitle = computed(() => {
    const titles: Record<string, string> = {
      '/': 'Home',
      '/session': 'Session',
      '/history': 'History',
      '/plan': 'Plan',
      '/settings': 'Settings',
      '/profile': 'Profile',
    };
    return titles[this.currentPath()] ?? 'Home';
  });

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(event => this.currentPath.set(event.urlAfterRedirects));
  }

  navigate(path: string): void {
    if (this.currentPath() === path) return;
    void this.router.navigateByUrl(path);
  }
}
