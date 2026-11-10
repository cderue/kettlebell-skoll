import { ApplicationSettings } from '@nativescript/core';

export class MobileJsonStorage {
  getItem(key: string): string | null {
    if (ApplicationSettings.hasKey(key)) return ApplicationSettings.getString(key);

    const legacyStorage = this.getBrowserStorage();
    const legacyValue = legacyStorage?.getItem(key) ?? null;
    if (legacyValue === null) return null;

    ApplicationSettings.setString(key, legacyValue);
    try { legacyStorage?.removeItem(key); } catch {}
    return legacyValue;
  }

  setItem(key: string, value: string): void {
    ApplicationSettings.setString(key, value);
  }

  removeItem(key: string): void {
    ApplicationSettings.remove(key);
    try { this.getBrowserStorage()?.removeItem(key); } catch {}
  }

  private getBrowserStorage(): Storage | null {
    try {
      if (typeof globalThis === 'undefined') return null;
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    } catch {
      return null;
    }
  }
}

export const mobileJsonStorage = new MobileJsonStorage();
