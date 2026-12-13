import type { AuthSession } from '@application/ports/auth-service';
import { SecureStoreAuthSessionStore } from '@frameworks/storage/secure-store-auth-session-store';

import { AuthSessionMother, NOW } from './auth-session-mother';
import { FakeSecureStorage } from './fake-secure-storage';
import { StoredAuthSessionMother } from './stored-auth-session-mother';

type SavedKind = 'aPlayer' | 'anExpiredPlayer';

/** The ways the phone's stored text can be damaged. */
export type CorruptValueKind =
  | 'aNotJsonValue'
  | 'aJsonNull'
  | 'aValueWithoutTheToken'
  | 'aValueWithoutTheUser'
  | 'aValueWithATextExpiry'
  | 'aValueWithAnUnknownRole';

/**
 * Testing API: the account session kept in the phone's secure storage
 * (CU-10 step 6, CU-11 A5). `given` records what the phone holds; `when`
 * builds the session with the Mother, saves it through one store, and reads
 * it from a fresh store on the same storage (the app opens again); `then`
 * holds the assertions.
 */
export class SecureStoreAuthSessionTestAPI {
  private readonly clock = { now: () => NOW };

  private savedKind: SavedKind | null = null;
  private corruptKind: CorruptValueKind | null = null;
  private loggedOut = false;
  private savedSession: AuthSession | null = null;
  private loadedSession: AuthSession | null = null;
  private active: boolean | null = null;
  private ran = false;

  // GIVEN
  givenAPlayerSaved(): this {
    this.savedKind = 'aPlayer';
    return this;
  }

  givenAnExpiredPlayerSaved(): this {
    this.savedKind = 'anExpiredPlayer';
    return this;
  }

  givenTheyLoggedOut(): this {
    this.loggedOut = true;
    return this;
  }

  givenTheStoredValueIsDamaged(kind: CorruptValueKind): this {
    this.corruptKind = kind;
    return this;
  }

  // WHEN
  async whenTheAppOpensAgain(): Promise<this> {
    const storage = await this.prepare();
    this.loadedSession = await this.openStore(storage).load();
    this.ran = true;
    return this;
  }

  async whenWeAskIfThereIsAnActiveSession(): Promise<this> {
    const storage = await this.prepare();
    this.active = await this.openStore(storage).hasActiveSession();
    this.ran = true;
    return this;
  }

  async whenWeLoadTheActiveSession(): Promise<this> {
    const storage = await this.prepare();
    this.loadedSession = await this.openStore(storage).loadActive();
    this.ran = true;
    return this;
  }

  // THEN
  thenTheyAreStillLoggedIn(): this {
    this.ensureRan();
    expect(this.savedSession).not.toBeNull();
    expect(this.loadedSession).toEqual(this.savedSession);
    return this;
  }

  thenThereIsNoSession(): this {
    this.ensureRan();
    expect(this.loadedSession).toBeNull();
    return this;
  }

  thenTheSessionIsActive(): this {
    this.ensureRan();
    expect(this.active).toBe(true);
    return this;
  }

  thenTheSessionIsNotActive(): this {
    this.ensureRan();
    expect(this.active).toBe(false);
    return this;
  }

  private async prepare(): Promise<FakeSecureStorage> {
    const storage = new FakeSecureStorage();
    const firstOpening = this.openStore(storage);
    if (this.savedKind !== null) {
      this.savedSession = AuthSessionMother[this.savedKind]();
      await firstOpening.save(this.savedSession);
    }
    if (this.loggedOut) await firstOpening.clear();
    if (this.corruptKind !== null) await this.damage(storage);
    return storage;
  }

  /**
   * The storage key is private to the adapter, so it is learned from the
   * adapter: it saves a session and the one key that appears is overwritten
   * with the damaged text.
   */
  private async damage(storage: FakeSecureStorage): Promise<void> {
    if (this.corruptKind === null) return;
    const probe = new FakeSecureStorage();
    await this.openStore(probe).save(AuthSessionMother.aPlayer());
    const [key] = probe.keys();
    if (probe.keys().length !== 1 || key === undefined) {
      throw new Error(
        'SecureStoreAuthSessionTestAPI: expected the session under one key',
      );
    }
    await storage.setItemAsync(
      key,
      StoredAuthSessionMother[this.corruptKind](),
    );
  }

  private openStore(storage: FakeSecureStorage): SecureStoreAuthSessionStore {
    return new SecureStoreAuthSessionStore(this.clock, storage);
  }

  private ensureRan(): void {
    if (!this.ran) {
      throw new Error(
        'SecureStoreAuthSessionTestAPI: call a when... method first',
      );
    }
  }
}
