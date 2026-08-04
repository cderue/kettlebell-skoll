import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { HistoryService } from '../../history/application/history.service';
import { SyncService } from '../application/sync.service';

@Component({
  selector: 'app-sync-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sync-page.component.html',
  styleUrl: './sync-page.component.scss',
})
export class SyncPageComponent {
  readonly i18n = inject(I18nService);
  readonly sync = inject(SyncService);
  readonly history = inject(HistoryService);

  readonly t = this.i18n.t;
  showApiKey = false;

  formatDate(iso: string | null): string {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return d.toLocaleString();
    } catch {
      return iso;
    }
  }

  onUrlChange(value: string): void {
    this.sync.setBaseUrl(value);
  }

  onApiKeyChange(value: string): void {
    this.sync.setApiKey(value);
  }

  toggleApiKeyVisibility(): void {
    this.showApiKey = !this.showApiKey;
  }

  trigger(): void {
    void this.sync.sync();
  }
}
