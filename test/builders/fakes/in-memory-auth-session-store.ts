import type { AuthSession } from '@application/ports/auth-service';
import {
  type IAuthSessionStore,
  isSessionExpired,
} from '@application/ports/auth-session-store';
import type { ISessionProvider } from '@application/ports/session-provider';

/**
 * Fake: the phone's secure storage of the account session, kept in memory.
 * Reading it can fail, as a locked or corrupt keychain does.
 */
export class InMemoryAuthSessionStore
  implements IAuthSessionStore, ISessionProvider
{
  private loadError: Error | null = null;
  private readonly saveWaiters: (() => void)[] = [];

  /** `now` tells when a stored session expires; the real clock by default. */
  constructor(
    private session: AuthSession | null = null,
    private readonly now: () => number = () => Date.now(),
  ) {}

  failLoadingWith(error: Error): void {
    this.loadError = error;
  }

  load(): Promise<AuthSession | null> {
    if (this.loadError !== null) return Promise.reject(this.loadError);
    return Promise.resolve(this.session);
  }

  async loadActive(): Promise<AuthSession | null> {
    const session = await this.load();
    return session !== null && !isSessionExpired(session, this.now())
      ? session
      : null;
  }

  save(session: AuthSession): Promise<void> {
    this.session = session;
    for (const resolve of this.saveWaiters.splice(0)) resolve();
    return Promise.resolve();
  }

  /** Resolves once the store receives a new saved session, without timers. */
  waitForSave(): Promise<void> {
    return new Promise((resolve) => this.saveWaiters.push(resolve));
  }

  clear(): Promise<void> {
    this.session = null;
    return Promise.resolve();
  }

  async hasActiveSession(): Promise<boolean> {
    return (await this.loadActive()) !== null;
  }

  /** The session the phone keeps now, or `null`. */
  stored(): AuthSession | null {
    return this.session;
  }
}
