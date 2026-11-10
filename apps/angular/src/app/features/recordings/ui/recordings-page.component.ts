import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { RecordingsService } from '../application/recordings.service';

@Component({
  selector: 'app-recordings-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './recordings-page.component.html',
  styleUrl: './recordings-page.component.scss',
})
export class RecordingsPageComponent implements OnInit, OnDestroy {
  readonly i18n = inject(I18nService);
  readonly recordingsService = inject(RecordingsService);
  readonly t = this.i18n.t;

  readonly playingId = signal<string | null>(null);
  readonly playingUrl = signal<string | null>(null);

  ngOnInit(): void {
    void this.recordingsService.refresh();
  }

  ngOnDestroy(): void {
    this.revokeCurrentUrl();
  }

  async play(id: string): Promise<void> {
    this.revokeCurrentUrl();
    const url = await this.recordingsService.getBlobUrl(id);
    if (url) {
      this.playingUrl.set(url);
      this.playingId.set(id);
    }
  }

  closePlayer(): void {
    this.revokeCurrentUrl();
    this.playingUrl.set(null);
    this.playingId.set(null);
  }

  async download(id: string): Promise<void> {
    const url = await this.recordingsService.getBlobUrl(id);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `half-snatch-${id}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async delete(id: string): Promise<void> {
    if (!confirm(this.t().recordingsConfirmDelete)) return;
    if (this.playingId() === id) this.closePlayer();
    await this.recordingsService.delete(id);
  }

  async clearAll(): Promise<void> {
    if (!confirm(this.t().recordingsConfirmClear)) return;
    this.closePlayer();
    await this.recordingsService.clear();
  }

  formatDate(ts: number): string {
    return new Date(ts).toLocaleString();
  }

  formatDuration(ms: number): string {
    const total = Math.round(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private revokeCurrentUrl(): void {
    const url = this.playingUrl();
    if (url) URL.revokeObjectURL(url);
  }
}
