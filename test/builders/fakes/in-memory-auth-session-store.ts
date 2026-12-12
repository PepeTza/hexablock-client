import type { AuthSession } from '@application/ports/auth-service';
import type { IAuthSessionStore } from '@application/ports/auth-session-store';

/** Fake: the phone's secure storage of the account session, kept in memory. */
export class InMemoryAuthSessionStore implements IAuthSessionStore {
  constructor(private session: AuthSession | null = null) {}

  load(): Promise<AuthSession | null> {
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
