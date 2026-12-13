import { AuthSessionMother } from './auth-session-mother';

/**
 * Object Mother (test data): the raw text the phone may hold where the
 * account session was saved. Unlike `AuthSessionMother` the actors here are
 * damaged on purpose: each one breaks the session in one way. `build` is the
 * only place that makes the text and refuses an empty one (an empty text is
 * "nothing saved", not a damaged session).
 */
export class StoredAuthSessionMother {
  static aNotJsonValue(): string {
    return StoredAuthSessionMother.build('{not json');
  }

  static aJsonNull(): string {
    return StoredAuthSessionMother.build('null');
  }

  static aValueWithoutTheToken(): string {
    const { accessToken, ...rest } = AuthSessionMother.aPlayer();
    void accessToken;
    return StoredAuthSessionMother.build(JSON.stringify(rest));
  }

  static aValueWithoutTheUser(): string {
    const { userId, ...rest } = AuthSessionMother.aPlayer();
    void userId;
    return StoredAuthSessionMother.build(JSON.stringify(rest));
  }

  static aValueWithATextExpiry(): string {
    return StoredAuthSessionMother.build(
      JSON.stringify({ ...AuthSessionMother.aPlayer(), expiresAt: 'tomorrow' }),
    );
  }

  static aValueWithAnUnknownRole(): string {
    return StoredAuthSessionMother.build(
      JSON.stringify({ ...AuthSessionMother.aPlayer(), role: 'owner' }),
    );
  }

  private static build(text: string): string {
    if (text.trim() === '') {
      throw new Error('StoredAuthSessionMother: refused an empty value');
    }
    return text;
  }
}
