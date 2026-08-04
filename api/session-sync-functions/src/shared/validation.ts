import { SessionRecord } from './models';

export function isSessionRecord(value: unknown): value is SessionRecord {
  if (!value || typeof value !== 'object') return false;
  const session = value as Record<string, unknown>;
  return typeof session.id === 'string' && session.id.length > 0;
}

export function toUniqueSessions(input: unknown[]): SessionRecord[] {
  const byId = new Map<string, SessionRecord>();
  for (const raw of input) {
    if (!isSessionRecord(raw)) continue;
    byId.set(raw.id, raw);
  }
  return [...byId.values()];
}
