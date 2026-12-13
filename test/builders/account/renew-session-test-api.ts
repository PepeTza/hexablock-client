import type { Either } from '@application/common/either';
import type {
  ISessionRenewal,
  RenewSessionResult,
} from '@application/ports/auth-service';
import {
  type RenewSessionOutcome,
  RenewSessionUseCase,
} from '@application/use-cases/renew-session';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const RENEWED_SESSION = AuthSessionMother.aPlayer({
  accessToken: 'renewed-token',
  expiresAt: NOW + 91 * ONE_DAY_MS,
});

/**
 * Fake: the server's `POST /auth/refresh` endpoint (CU-11). Records the
 * tokens sent so tests can assert whether a request reached the network.
 */
class RecordingSessionRenewal implements ISessionRenewal {
  private readonly tokens: string[] = [];

  constructor(private readonly answer: RenewSessionResult) {}

  renew(accessToken: string): Promise<RenewSessionResult> {
    this.tokens.push(accessToken);
    return Promise.resolve(this.answer);
  }

  receivedTokens(): readonly string[] {
    return [...this.tokens];
  }
}

/**
 * Testing API: automatic session renewal when the app opens (CU-11, RNF-10).
 * `given` records the stored session and the server's response; `when` runs
 * `RenewSessionUseCase`; `then` checks the stored session, the outcome, and
 * whether the server was called.
 */
export class RenewSessionTestAPI {
  private session: SessionState = 'active';
  private serverAnswer: RenewSessionResult = {
    status: 'renewed',
    session: RENEWED_SESSION,
  };
  private store: InMemoryAuthSessionStore | undefined;
  private server: RecordingSessionRenewal | undefined;
  private outcome: Either<Error, RenewSessionOutcome> | undefined;

  givenTheSessionIs(state: SessionState): this {
    this.session = state;
    return this;
  }

  givenTheServerRenewsTheToken(): this {
    this.serverAnswer = { status: 'renewed', session: RENEWED_SESSION };
    return this;
  }

  givenTheServerIsUnavailable(): this {
    this.serverAnswer = { status: 'unavailable' };
    return this;
  }

  givenTheServerRejectsTheToken(): this {
    this.serverAnswer = { status: 'unauthorized' };
    return this;
  }

  async whenTheAppOpens(): Promise<this> {
    this.store = new InMemoryAuthSessionStore(storedSessionFor(this.session));
    this.server = new RecordingSessionRenewal(this.serverAnswer);
    this.outcome = await new RenewSessionUseCase({
      auth: this.server,
      sessions: this.store,
    }).execute();
    return this;
  }

  thenTheOutcomeIs(expected: RenewSessionOutcome['status']): this {
    expect(this.theOutcome()).toEqual({ status: expected });
    return this;
  }

  thenTheRenewedSessionIsStored(): this {
    expect(this.theStore().stored()).toEqual(RENEWED_SESSION);
    return this;
  }

  thenTheCurrentSessionIsKept(): this {
    expect(this.theStore().stored()).toEqual(storedSessionFor(this.session));
    return this;
  }

  thenNoSessionIsStored(): this {
    expect(this.theStore().stored()).toBeNull();
    return this;
  }

  thenTheServerWasCalledWithTheCurrentToken(): this {
    expect(this.theServer().receivedTokens()).toEqual([
      AuthSessionMother.aPlayer().accessToken,
    ]);
    return this;
  }

  thenTheServerWasNotCalled(): this {
    expect(this.theServer().receivedTokens()).toEqual([]);
    return this;
  }

  private theOutcome(): RenewSessionOutcome {
    if (this.outcome === undefined) {
      throw new Error('RenewSessionTestAPI: call whenTheAppOpens() first');
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (result) => result,
    );
  }

  private theStore(): InMemoryAuthSessionStore {
    this.theOutcome();
    if (this.store === undefined) {
      throw new Error('RenewSessionTestAPI: call whenTheAppOpens() first');
    }
    return this.store;
  }

  private theServer(): RecordingSessionRenewal {
    this.theOutcome();
    if (this.server === undefined) {
      throw new Error('RenewSessionTestAPI: call whenTheAppOpens() first');
    }
    return this.server;
  }
}
