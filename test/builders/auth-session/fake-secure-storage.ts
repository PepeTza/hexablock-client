import type { SecureKeyValueStorage } from '@frameworks/storage/secure-store-auth-session-store';

/** Fake: the phone's secure storage, kept in memory. */
export class FakeSecureStorage implements SecureKeyValueStorage {
  private readonly items = new Map<string, string>();

  getItemAsync(key: string): Promise<string | null> {
    return Promise.resolve(this.items.get(key) ?? null);
  }

  setItemAsync(key: string, value: string): Promise<void> {
    this.items.set(key, value);
    return Promise.resolve();
  }

  deleteItemAsync(key: string): Promise<void> {
    this.items.delete(key);
    return Promise.resolve();
  }

  /** Every key that holds a value. */
  keys(): readonly string[] {
    return [...this.items.keys()];
  }
}
