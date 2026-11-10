import { Component, NO_ERRORS_SCHEMA, inject } from '@angular/core';
import { NativeScriptCommonModule } from '@nativescript/angular';
import { HistoryService } from '@demo-workspace-cliwrap/shared-core';

@Component({
  standalone: true,
  imports: [NativeScriptCommonModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './history-page.component.html',
  styleUrl: './shared.css',
})
export class HistoryPageComponent {
  readonly history = inject(HistoryService);
}
