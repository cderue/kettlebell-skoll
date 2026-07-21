export class MobileJsonStorage {
  private readonly memory = new Map<string, string>();

  getItem(key: string): string | null {
    try {
      const storage = this.getBrowserStorage();
      if (storage) return storage.getItem(key);
      return this.memory.has(key) ? this.memory.get(key)! : null;
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      const storage = this.getBrowserStorage();
      if (storage) {
        storage.setItem(key, value);
        return;
      }
      this.memory.set(key, value);
    } catch {
      this.memory.set(key, value);
    }
  }

  removeItem(key: string): void {
    try {
      const storage = this.getBrowserStorage();
      if (storage) {
        storage.removeItem(key);
        return;
      }
      this.memory.delete(key);
    } catch {
      this.memory.delete(key);
    }
  }

  private getBrowserStorage(): Storage | null {
    if (typeof globalThis === 'undefined') return null;
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    return storage ?? null;
  }
}

export const mobileJsonStorage = new MobileJsonStorage();
