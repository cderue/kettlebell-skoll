import { Injectable } from '@angular/core';
import { Recording, RecordingMetadata } from '../domain/recording';

const DB_NAME = 'half-snatch-recordings';
const STORE = 'recordings';
const DB_VERSION = 1;

@Injectable({ providedIn: 'root' })
export class RecordingsRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available in this environment.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('startedAt', 'startedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open recordings DB.'));
    });
    return this.dbPromise;
  }

  async listMetadata(): Promise<RecordingMetadata[]> {
    const db = await this.openDb();
    return new Promise<RecordingMetadata[]>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as Recording[]) ?? [];
        const meta = rows
          .map(({ id, startedAt, durationMs, mimeType, sizeBytes }) => ({
            id, startedAt, durationMs, mimeType, sizeBytes,
          }))
          .sort((a, b) => b.startedAt - a.startedAt);
        resolve(meta);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async getBlob(id: string): Promise<Blob | null> {
    const db = await this.openDb();
    return new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => {
        const row = req.result as Recording | undefined;
        resolve(row?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async add(recording: Recording): Promise<void> {
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(recording);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async delete(id: string): Promise<void> {
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
