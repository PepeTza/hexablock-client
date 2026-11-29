import type { AuthSession } from '@application/ports/auth-service';
import type { IAuthSessionStore } from '@application/ports/auth-session-store';

/**
 * Keeps the admin session in memory for the open tab only, as the panel did
 * before. Replacing it with a browser-storage store would let the panel
 * resume the session after a reload.
 */
export class MemorySessionStore implements IAuthSessionStore {
  private session: AuthSession | null = null;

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
}
