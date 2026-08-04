import { Injectable } from '@angular/core';
import { SessionRecord } from '../../history/domain/session-record';

export interface SyncResponse {
  pushed: number;
  total: number;
  sessions: SessionRecord[];
}

/**
 * Thin fetch-based client for the sync backend.
 * Lives in infrastructure: no business logic, no signals.
 */
@Injectable({ providedIn: 'root' })
export class SyncApiClient {
  async health(baseUrl: string, apiKey?: string): Promise<boolean> {
    try {
      const res = await fetch(this.url(baseUrl, '/api/health'), {
        method: 'GET',
        headers: this.headers(undefined, apiKey),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async fetchAll(baseUrl: string, apiKey?: string): Promise<SessionRecord[]> {
    const res = await fetch(this.url(baseUrl, '/api/sessions'), {
      method: 'GET',
      headers: this.headers(undefined, apiKey),
    });
    if (!res.ok) {
      throw new Error(`Fetch failed: HTTP ${res.status} ${res.statusText}`);
    }
    const body = (await res.json()) as { sessions?: SessionRecord[] };
    return Array.isArray(body.sessions) ? body.sessions : [];
  }

  async sync(baseUrl: string, sessions: SessionRecord[], apiKey?: string): Promise<SyncResponse> {
    const res = await fetch(this.url(baseUrl, '/api/sessions/sync'), {
      method: 'POST',
      headers: this.headers('application/json', apiKey),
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

  private headers(contentType?: string, apiKey?: string): HeadersInit {
    const headers: Record<string, string> = {};
    if (contentType) headers['Content-Type'] = contentType;
    const trimmed = apiKey?.trim();
    if (trimmed) headers['x-api-key'] = trimmed;
    return headers;
  }
}
