import type { AuthRole, AuthSession } from '@application/ports/auth-service';

/** The moment every account test happens at (epoch milliseconds). */
export const NOW = Date.parse('2026-11-28T12:00:00Z');

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export interface AuthSessionOverrides {
  readonly userId?: string;
  readonly accessToken?: string;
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

  static anAdmin(overrides: AuthSessionOverrides = {}): AuthSession {
    return AuthSessionMother.build({ ...overrides, role: 'admin' });
  }

  /** A player whose token expired right now (CU-11 A5). */
  static anExpiredPlayer(overrides: AuthSessionOverrides = {}): AuthSession {
    return AuthSessionMother.build({
      ...overrides,
      role: 'player',
      expiresAt: NOW,
    });
  }

  private static build(data: AuthSessionOverrides): AuthSession {
    const session: AuthSession = {
      userId: data.userId ?? 'user-1',
      accessToken: data.accessToken ?? 'synthetic-token',
      username: data.username ?? 'test_player',
      role: data.role ?? 'player',
      expiresAt: data.expiresAt ?? NOW + NINETY_DAYS_MS,
    };
    if (
      session.userId.trim() === '' ||
      session.accessToken.trim() === '' ||
      session.username.trim() === '' ||
      !Number.isFinite(session.expiresAt)
    ) {
      throw new Error('AuthSessionMother: refused an invalid session');
    }
    return session;
  }
}
