import type { SecureKeyValueStorage } from './secure-store-auth-session-store';

/** The part of the browser's `Storage` this adapter uses, injectable in tests. */
export type BrowserStorage = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem'
>;

/**
 * Adapter: the account session on the web (#230, D-24). `expo-secure-store`
 * has no web implementation, so the session goes to the browser's
 * `localStorage`, which survives reloading and closing the tab. Unlike the
 * Android Keystore it is not encrypted: any script running on the page can
 * read it, which is the accepted trade-off of the web build (docs/web-hosting.md).
 */
export class LocalKeyValueStorage implements SecureKeyValueStorage {
  constructor(private readonly storage: BrowserStorage) {}

  getItemAsync(key: string): Promise<string | null> {
    return Promise.resolve(this.storage.getItem(key));
  }

  setItemAsync(key: string, value: string): Promise<void> {
    this.storage.setItem(key, value);
    return Promise.resolve();
  }

  deleteItemAsync(key: string): Promise<void> {
    this.storage.removeItem(key);
    return Promise.resolve();
  }
}

export const platformKeyValueStorage: SecureKeyValueStorage =
  new LocalKeyValueStorage(globalThis.localStorage);
