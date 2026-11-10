import { Injectable } from '@angular/core';
import { SessionRecord } from '../../history/domain/session-record';

export interface SyncResponse {
  pushed: number;
  total: number;
  sessions: SessionRecord[];
}

/**
 * Thin fetch-based client for the Node.js backend.
 * Lives in infrastructure: no business logic, no signals.
 */
@Injectable({ providedIn: 'root' })
export class SyncApiClient {
  async health(baseUrl: string): Promise<boolean> {
    try {
      const res = await fetch(this.url(baseUrl, '/api/health'), { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  }

  async fetchAll(baseUrl: string): Promise<SessionRecord[]> {
    const res = await fetch(this.url(baseUrl, '/api/sessions'), { method: 'GET' });
    if (!res.ok) {
      throw new Error(`Fetch failed: HTTP ${res.status} ${res.statusText}`);
    }
    const body = (await res.json()) as { sessions?: SessionRecord[] };
    return Array.isArray(body.sessions) ? body.sessions : [];
  }

  async sync(baseUrl: string, sessions: SessionRecord[]): Promise<SyncResponse> {
    const res = await fetch(this.url(baseUrl, '/api/sessions/sync'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions }),
    });
    if (!res.ok) {
      throw new Error(`Sync failed: HTTP ${res.status} ${res.statusText}`);
    }
    return (await res.json()) as SyncResponse;
  }

  private url(baseUrl: string, path: string): string {
    const trimmed = baseUrl.replace(/\/+$/, '');
    return `${trimmed}${path}`;
  }
}
