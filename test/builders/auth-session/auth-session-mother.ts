import type { AuthRole, AuthSession } from '@application/ports/auth-service';

import { NOW } from '../auth-test-builder';

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export interface AuthSessionOverrides {
  readonly username?: string;
  readonly role?: AuthRole;
  readonly expiresAt?: number;
}

/**
 * Object Mother (test data): the account sessions the tests talk about. Every
 * actor is static and goes through `build`, the only place that assembles a
 * session and the one that refuses an invalid one.
 */
export class AuthSessionMother {
  static aPlayer(overrides: AuthSessionOverrides = {}): AuthSession {
    return AuthSessionMother.build({ role: 'player', ...overrides });
  }

  private static build(data: AuthSessionOverrides): AuthSession {
    const session: AuthSession = {
      userId: 'user-1',
      accessToken: 'synthetic-token',
      username: data.username ?? 'test_player',
      role: data.role ?? 'player',
      expiresAt: data.expiresAt ?? NOW + NINETY_DAYS_MS,
    };
    if (session.username.trim() === '' || !Number.isFinite(session.expiresAt)) {
      throw new Error('AuthSessionMother: refused an invalid session');
    }
    return session;
  }
}
