import type { ISessionProvider } from '@application/ports/session-provider';

/** Fake: answers whether an account session is active. It can be told to fail. */
export class FixedSessionProvider implements ISessionProvider {
  private active = false;
  private error: Error | null = null;

  setActive(active: boolean): void {
    this.active = active;
  }

  failWith(error: Error): void {
    this.error = error;
  }

  hasActiveSession(): Promise<boolean> {
    if (this.error !== null) return Promise.reject(this.error);
    return Promise.resolve(this.active);
  }
}
