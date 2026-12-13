import type { AuthSession } from '@application/ports/auth-service';
import type { IAuthSessionStore } from '@application/ports/auth-session-store';

/**
 * Fake: the phone's secure storage of the account session, kept in memory.
 * Reading it can fail, as a locked or corrupt keychain does.
 */
export class InMemoryAuthSessionStore implements IAuthSessionStore {
  private loadError: Error | null = null;

  constructor(private session: AuthSession | null = null) {}

  failLoadingWith(error: Error): void {
    this.loadError = error;
  }

  load(): Promise<AuthSession | null> {
    if (this.loadError !== null) return Promise.reject(this.loadError);
    return Promise.resolve(this.session);
  }

  save(session: AuthSession): Promise<void> {
    this.session = session;
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.session = null;
    return Promise.resolve();
  }

  /** The session the phone keeps now, or `null`. */
  stored(): AuthSession | null {
    return this.session;
  }
}
