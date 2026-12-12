import { HttpAuthService } from '@adapters/http/http-auth-service';
import type { IClock } from '@application/ports/logger';
import type {
  AuthSession,
  Credentials,
  RegisterResult,
} from '@application/ports/auth-service';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

const CREDENTIALS: Credentials = {
  username: 'test_player',
  password: 'synthetic-password',
};

/**
 * Testing API: `HttpAuthService`, the log-in and register endpoints
 * (`POST /auth/login`, `POST /auth/register`). The server answers with the
 * session of `AuthSessionMother.aPlayer()` unless told otherwise; the clock
 * stands at `NOW`.
 */
export class AuthHttpTestAPI extends HttpAdapterTestAPI<RegisterResult> {
  /** Set only when the answer carries a token whose expiry is checked. */
  private clock: IClock | undefined;

  givenTheServerAcceptsTheAccount(): this {
    this.server.answering(200, sessionAnswer(AuthSessionMother.aPlayer()));
    this.clock = { now: () => NOW };
    return this;
  }

  /** The token the server sends expired at the moment it arrived. */
  givenTheServerSendsAnExpiredToken(): this {
    this.server.answering(
      200,
      sessionAnswer(AuthSessionMother.anExpiredPlayer()),
    );
    this.clock = { now: () => NOW };
    return this;
  }

  /** The account's role is one the app does not know. */
  givenAnAccountWithAnUnknownRole(): this {
    this.server.answering(200, {
      ...sessionAnswer(AuthSessionMother.aPlayer()),
      user: {
        id: AuthSessionMother.aPlayer().userId,
        username: AuthSessionMother.aPlayer().username,
        role: 'moderator',
      },
    });
    this.clock = { now: () => NOW };
    return this;
  }

  givenAnAnswerWithoutTheSessionFields(): this {
    this.server.answering(201, {
      accessToken: AuthSessionMother.aPlayer().accessToken,
      user: { id: AuthSessionMother.aPlayer().userId },
    });
    return this;
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.call(() => this.adapter().login(CREDENTIALS));
  }

  whenThePlayerRegisters(): Promise<this> {
    return this.call(() => this.adapter().register(CREDENTIALS));
  }

  thenThePlayerSessionIsReturned(): this {
    expect(this.theResult()).toEqual({
      status: 'authenticated',
      session: AuthSessionMother.aPlayer(),
    });
    return this;
  }

  thenTheAnswerIs(
    status: Exclude<RegisterResult['status'], 'authenticated'>,
  ): this {
    expect(this.theResult()).toEqual({ status });
    return this;
  }

  private adapter(): HttpAuthService {
    return new HttpAuthService(
      BASE_URL,
      this.server.request,
      undefined,
      this.clock,
    );
  }
}

function sessionAnswer(session: AuthSession) {
  return {
    accessToken: session.accessToken,
    expiresAt: new Date(session.expiresAt).toISOString(),
    user: {
      id: session.userId,
      username: session.username,
      role: session.role,
    },
  };
}
