import type { AuthSession } from '@application/ports/auth-service';
import {
  type IAuthSessionStore,
  isSessionExpired,
} from '@application/ports/auth-session-store';
import type { IClock } from '@application/ports/logger';

/**
 * Keeps the admin session in memory for the open tab only, as the panel did
 * before. Replacing it with a browser-storage store would let the panel
 * resume the session after a reload.
 */
export class MemorySessionStore implements IAuthSessionStore {
  private session: AuthSession | null = null;

  constructor(private readonly clock: IClock = { now: Date.now }) {}

  load(): Promise<AuthSession | null> {
    return Promise.resolve(this.session);
  }

  loadActive(): Promise<AuthSession | null> {
    const active =
      this.session !== null && !isSessionExpired(this.session, this.clock.now())
        ? this.session
        : null;
    return Promise.resolve(active);
  }

  save(session: AuthSession): Promise<void> {
    this.session = session;
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.session = null;
    return Promise.resolve();
  }
}
