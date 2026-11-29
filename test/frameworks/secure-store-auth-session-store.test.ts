import {
  type SecureKeyValueStorage,
  SecureStoreAuthSessionStore,
} from '@frameworks/storage/secure-store-auth-session-store';
import { aSession, NOW } from '@test/builders/auth-test-builder';

class FakeSecureStorage implements SecureKeyValueStorage {
  readonly items = new Map<string, string>();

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
}

const clock = { now: () => NOW };

describe('SecureStoreAuthSessionStore', () => {
  it('should_load_the_saved_session_when_the_app_opens_again', async () => {
    // Arrange
    const storage = new FakeSecureStorage();
    const session = aSession();
    await new SecureStoreAuthSessionStore(clock, storage).save(session);

    // Act
    const loaded = await new SecureStoreAuthSessionStore(clock, storage).load();

    // Assert
    expect(loaded).toEqual(session);
  });

  it('should_report_no_active_session_when_the_stored_session_has_expired', async () => {
    // Arrange
    const store = new SecureStoreAuthSessionStore(
      clock,
      new FakeSecureStorage(),
    );
    await store.save(aSession({ expiresAt: NOW }));

    // Act
    const active = await store.hasActiveSession();

    // Assert
    expect(active).toBe(false);
  });

  it('should_report_an_active_session_when_the_stored_session_is_valid', async () => {
    // Arrange
    const store = new SecureStoreAuthSessionStore(
      clock,
      new FakeSecureStorage(),
    );
    await store.save(aSession());

    // Act
    const active = await store.hasActiveSession();

    // Assert
    expect(active).toBe(true);
  });

  it('should_load_no_session_when_the_stored_value_is_corrupt', async () => {
    // Arrange
    const storage = new FakeSecureStorage();
    storage.items.set('hexablock.auth-session', '{not json');
    const store = new SecureStoreAuthSessionStore(clock, storage);

    // Act
    const loaded = await store.load();

    // Assert
    expect(loaded).toBeNull();
  });
});
