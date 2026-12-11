import type { AuthSession } from '@application/ports/auth-service';
import { SecureStoreAuthSessionStore } from '@frameworks/storage/secure-store-auth-session-store';
import {
  type BrowserStorage,
  LocalKeyValueStorage,
} from '@frameworks/storage/platform-key-value-storage.web';

import { NOW } from '../auth-test-builder';
import { AuthSessionMother } from './auth-session-mother';

/** The browser's `localStorage`, kept in memory: it outlives a page reload. */
class FakeBrowserStorage implements BrowserStorage {
  private readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}

type PlayerKind = 'aPlayer';

/**
 * Testing API: the account session in the web build (#230). `given` only
 * records conditions; `when` builds the session with the Mother, saves it
 * from one page, reloads, and reads it from a fresh page on the same browser
 * storage; `then` holds the assertions.
 */
export class WebAuthSessionTestAPI {
  private readonly browser = new FakeBrowserStorage();
  private readonly clock = { now: () => NOW };

  private playerKind: PlayerKind | null = null;
  private loggedOut = false;
  private savedSession: AuthSession | null = null;
  private loadedSession: AuthSession | null = null;

  // GIVEN
  givenAPlayerLoggedIn(): this {
    this.playerKind = 'aPlayer';
    return this;
  }

  givenTheyLoggedOut(): this {
    this.loggedOut = true;
    return this;
  }

  // WHEN
  async whenThePageIsReloaded(): Promise<this> {
    const firstPage = this.openPage();
    if (this.playerKind !== null) {
      this.savedSession = AuthSessionMother[this.playerKind]();
      await firstPage.save(this.savedSession);
    }
    if (this.loggedOut) await firstPage.clear();

    this.loadedSession = await this.openPage().load();
    return this;
  }

  // THEN
  thenTheyAreStillLoggedIn(): this {
    expect(this.savedSession).not.toBeNull();
    expect(this.loadedSession).toEqual(this.savedSession);
    return this;
  }

  thenThereIsNoSession(): this {
    expect(this.loadedSession).toBeNull();
    return this;
  }

  private openPage(): SecureStoreAuthSessionStore {
    return new SecureStoreAuthSessionStore(
      this.clock,
      new LocalKeyValueStorage(this.browser),
    );
  }
}
