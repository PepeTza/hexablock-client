import type {
  AuthSession,
  Credentials,
  IAccountRegistration,
  IAuthService,
  LoginResult,
  RegisterResult,
} from '@application/ports/auth-service';
import {
  type IAuthSessionStore,
  isSessionExpired,
} from '@application/ports/auth-session-store';
import type { IEventBus } from '@application/ports/event-bus';
import type { ISessionProvider } from '@application/ports/session-provider';
import type { DomainEvent } from '@domain/engine/events/domain-event';

import { NOW } from './auth-session/auth-session-mother';

export { NOW };

/** Object Mother / Test Doubles for the account ports (CU-10, CU-11). */

export const VALID_CREDENTIALS: Credentials = {
  username: 'test_player',
  password: 'synthetic-password',
};

export function aSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    userId: 'user-1',
    accessToken: 'synthetic-token',
    username: 'test_player',
    role: 'player',
    expiresAt: NOW + 90 * 24 * 60 * 60 * 1000,
    ...overrides,
  };
}

/** Answers every call with the configured results. */
export class FakeAuthService implements IAuthService, IAccountRegistration {
  constructor(
    private readonly loginResult: LoginResult = {
      status: 'authenticated',
      session: aSession(),
    },
    private readonly registerResult: RegisterResult = loginResult,
  ) {}

  login(): Promise<LoginResult> {
    return Promise.resolve(this.loginResult);
  }

  register(): Promise<RegisterResult> {
    return Promise.resolve(this.registerResult);
  }
}

/** In-memory session store; like the real adapter, it also answers `ISessionProvider`. */
export class FakeAuthSessionStore
  implements IAuthSessionStore, ISessionProvider
{
  constructor(public session: AuthSession | null = null) {}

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

  hasActiveSession(): Promise<boolean> {
    return Promise.resolve(
      this.session !== null && !isSessionExpired(this.session, NOW),
    );
  }
}

/** Records every published event, so tests can assert what was announced. */
export class FakeEventBus implements IEventBus {
  readonly published: DomainEvent[] = [];

  publish(event: DomainEvent): void {
    this.published.push(event);
  }
}
