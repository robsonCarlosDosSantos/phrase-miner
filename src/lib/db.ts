// Dados no navegador (IndexedDB): nada sai do aparelho.

import { audioFileName } from './cartridge';
import type { CartridgeRecord, MinedWord } from './types';

export const DB_NAME = 'phrase-miner';
export const DB_VERSION = 1;

type StoreName = 'words' | 'cartridges' | 'audio' | 'kv';

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function audioKey(cartridgeId: string, n: number, slow: boolean): string {
  return `${cartridgeId}/${audioFileName(n, slow)}`;
}

export class MinerDb {
  private constructor(private readonly db: IDBDatabase) {}

  static open(name: string = DB_NAME, factory: IDBFactory = indexedDB): Promise<MinerDb> {
    return new Promise((resolve, reject) => {
      const request = factory.open(name, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('words', { keyPath: 'id' });
        db.createObjectStore('cartridges', { keyPath: 'id' });
        db.createObjectStore('audio');
        db.createObjectStore('kv');
      };
      request.onsuccess = () => resolve(new MinerDb(request.result));
      request.onerror = () => reject(request.error);
    });
  }

  close(): void {
    this.db.close();
  }

  private store(name: StoreName, mode: IDBTransactionMode): IDBObjectStore {
    return this.db.transaction(name, mode).objectStore(name);
  }

  private async putAll(name: StoreName, items: readonly unknown[]): Promise<void> {
    const transaction = this.db.transaction(name, 'readwrite');
    const store = transaction.objectStore(name);
    for (const item of items) {
      store.put(item);
    }
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  allWords(): Promise<MinedWord[]> {
    return promisify(this.store('words', 'readonly').getAll() as IDBRequest<MinedWord[]>);
  }

  putWords(words: readonly MinedWord[]): Promise<void> {
    return this.putAll('words', words);
  }

  async deleteWord(id: string): Promise<void> {
    await promisify(this.store('words', 'readwrite').delete(id));
  }

  allCartridges(): Promise<CartridgeRecord[]> {
    return promisify(this.store('cartridges', 'readonly').getAll() as IDBRequest<CartridgeRecord[]>);
  }

  putCartridges(cartridges: readonly CartridgeRecord[]): Promise<void> {
    return this.putAll('cartridges', cartridges);
  }

  async putAudio(key: string, blob: Blob): Promise<void> {
    await promisify(this.store('audio', 'readwrite').put(blob, key));
  }

  async audioKeys(): Promise<string[]> {
    const keys = await promisify(this.store('audio', 'readonly').getAllKeys());
    return keys.map(String);
  }

  async getAudio(key: string): Promise<Blob | undefined> {
    return (await promisify(this.store('audio', 'readonly').get(key))) as Blob | undefined;
  }

  async deleteAudio(key: string): Promise<void> {
    await promisify(this.store('audio', 'readwrite').delete(key));
  }

  async get<T>(key: string, fallback: T): Promise<T> {
    const value = (await promisify(this.store('kv', 'readonly').get(key))) as T | undefined;
    return value === undefined ? fallback : value;
  }

  async set<T>(key: string, value: T): Promise<void> {
    await promisify(this.store('kv', 'readwrite').put(value, key));
  }
}
