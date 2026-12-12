import { HttpAuthService } from '@adapters/http/http-auth-service';
import type {
  AuthSession,
  Credentials,
  RegisterResult,
} from '@application/ports/auth-service';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  BASE_URL,
  type ContractAnswer,
  HttpAdapterTestAPI,
  type Request,
} from './http-adapter-test-api';

const CREDENTIALS: Credentials = {
  username: 'test_player',
  password: 'synthetic-password',
};

type AccountAnswer =
  'the-session' | 'an-expired-token' | 'an-unknown-role' | 'no-session-fields';

/**
 * Testing API: `HttpAuthService`, the log-in and register endpoints
 * (`POST /auth/login`, `POST /auth/register`). The account answers carry the
 * session of `AuthSessionMother`; when one is sent, the clock stands at
 * `NOW` so its expiry is checked.
 */
export class AuthHttpTestAPI extends HttpAdapterTestAPI<
  RegisterResult,
  AccountAnswer
> {
  constructor() {
    super({ kind: 'status', status: 200 });
  }

  givenTheServerAcceptsTheAccount(): this {
    return this.givenTheServerSends('the-session');
  }

  /** The token the server sends expired at the moment it arrived. */
  givenTheServerSendsAnExpiredToken(): this {
    return this.givenTheServerSends('an-expired-token');
  }

  /** The account's role is one the app does not know. */
  givenAnAccountWithAnUnknownRole(): this {
    return this.givenTheServerSends('an-unknown-role');
  }

  givenAnAnswerWithoutTheSessionFields(): this {
    return this.givenTheServerSends('no-session-fields');
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.call((request) => this.adapter(request).login(CREDENTIALS));
  }

  whenThePlayerRegisters(): Promise<this> {
    return this.call((request) => this.adapter(request).register(CREDENTIALS));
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

  protected contractOf(answer: AccountAnswer): ContractAnswer {
    const player = AuthSessionMother.aPlayer();
    if (answer === 'an-expired-token')
      return {
        status: 200,
        body: sessionAnswer(AuthSessionMother.anExpiredPlayer()),
      };
    if (answer === 'an-unknown-role')
      return {
        status: 200,
        body: {
          ...sessionAnswer(player),
          user: {
            id: player.userId,
            username: player.username,
            role: 'moderator',
          },
        },
      };
    if (answer === 'no-session-fields')
      return {
        status: 201,
        body: { accessToken: player.accessToken, user: { id: player.userId } },
      };
    return { status: 200, body: sessionAnswer(player) };
  }

  /** The clock matters only when a session is sent; otherwise the adapter's own. */
  private adapter(request: Request): HttpAuthService {
    return new HttpAuthService(
      BASE_URL,
      request,
      undefined,
      this.theAnswerSent() === null ? undefined : { now: () => NOW },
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
