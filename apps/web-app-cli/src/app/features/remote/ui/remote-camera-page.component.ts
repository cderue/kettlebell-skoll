import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { RemoteCameraService } from '../../session/application/remote-camera.service';

type Facing = 'user' | 'environment';

@Component({
  selector: 'app-remote-camera-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './remote-camera-page.component.html',
  styleUrl: './remote-camera-page.component.scss',
})
export class RemoteCameraPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('previewEl', { static: false }) previewRef!: ElementRef<HTMLVideoElement>;

  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18nService);
  readonly remote = inject(RemoteCameraService);

  readonly t = this.i18n.t;
  readonly hostId = signal<string>('');
  readonly facing = signal<Facing>('environment');
  readonly localError = signal<string | null>(null);
  private localStream: MediaStream | null = null;

  readonly statusLabel = computed(() => {
    const s = this.remote.status();
    return this.t().remoteCamera.status[s];
  });

  ngAfterViewInit(): void {
    const id = this.route.snapshot.paramMap.get('peerId') ?? '';
    this.hostId.set(id);
  }

  async connect(): Promise<void> {
    this.localError.set(null);
    try {
      await this.acquireLocalStream();
      await this.remote.sendStreamTo(this.hostId(), this.localStream!);
    } catch (err) {
      this.localError.set(err instanceof Error ? err.message : String(err));
    }
  }

  async toggleFacing(): Promise<void> {
    this.facing.set(this.facing() === 'user' ? 'environment' : 'user');
    if (this.localStream) {
      this.releaseLocal();
      await this.connect();
    }
  }

  disconnect(): void {
    this.remote.stop();
    this.releaseLocal();
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  private async acquireLocalStream(): Promise<void> {
    this.releaseLocal();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: this.facing(),
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    this.localStream = stream;
    const v = this.previewRef?.nativeElement;
    if (v) {
      v.srcObject = stream;
      try { await v.play(); } catch { /* autoplay may be blocked until tap */ }
    }
  }

  private releaseLocal(): void {
    this.localStream?.getTracks().forEach(t => t.stop());
    this.localStream = null;
    if (this.previewRef?.nativeElement) {
      this.previewRef.nativeElement.srcObject = null;
    }
  }
}
