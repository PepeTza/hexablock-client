import type { Either } from '@application/common/either';
import type {
  AuthRole,
  AuthSession,
  Credentials,
  RegisterResult,
} from '@application/ports/auth-service';
import { LoginUseCase } from '@application/use-cases/login';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import type { CredentialIssue } from '@domain/account/credential-policy';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingAuthServer } from './recording-auth-server';

type AccountKind = 'player' | 'admin';

/**
 * Shared part of the two account forms (CU-10, CU-11): what the player types,
 * which account the server knows and what is checked afterwards. `given`
 * records the form and the server's answer in primitives; each subclass's
 * `when` sends the form to its use case with the server, session store and
 * event bus fakes.
 */
abstract class AccountFormTestAPI<TName extends string> {
  protected username = 'test_player';
  protected password = 'synthetic-password';
  protected account: AccountKind = 'player';
  protected refusal: TName | null = null;
  protected readonly sessions = new InMemoryAuthSessionStore();
  protected readonly events = new RecordingEventBus();
  protected server: RecordingAuthServer | undefined;
  protected outcome: Either<Error, RegisterResult> | undefined;

  givenTheUsername(username: string): this {
    this.username = username;
    return this;
  }

  givenThePassword(password: string): this {
    this.password = password;
    return this;
  }

  thenTheSessionIsReturned(): this {
    expect(this.theResult()).toEqual({
      status: 'authenticated',
      session: this.theAccountSession(),
    });
    return this;
  }

  thenTheSessionIsSaved(): this {
    this.theResult();
    expect(this.sessions.stored()).toEqual(this.theAccountSession());
    return this;
  }

  thenNoSessionIsSaved(): this {
    this.theResult();
    expect(this.sessions.stored()).toBeNull();
    return this;
  }

  thenSessionStartedIsAnnounced(): this {
    this.theResult();
    expect(this.events.events()).toEqual([
      { type: 'SessionStarted', userId: this.theAccountSession().userId },
    ]);
    return this;
  }

  thenNothingIsAnnounced(): this {
    this.theResult();
    expect(this.events.events()).toEqual([]);
    return this;
  }

  thenTheServerAnswerIsForwarded(): this {
    if (this.refusal === null) {
      throw new Error(
        `${this.constructor.name}: give the server's refusal in a given…() first`,
      );
    }
    expect(this.theResult()).toEqual({ status: this.refusal });
    return this;
  }

  /** Refused on the phone with exactly these broken rules, in order. */
  thenTheFormIsRefusedFor(...issues: CredentialIssue[]): this {
    expect(this.theResult()).toEqual({ status: 'invalid-input', issues });
    return this;
  }

  thenTheServerIsNotAsked(): this {
    this.theResult();
    expect(this.theServer().received()).toEqual([]);
    return this;
  }

  protected theForm(): Credentials {
    return { username: this.username, password: this.password };
  }

  protected theAccountSession(): AuthSession {
    return this.account === 'admin'
      ? AuthSessionMother.anAdmin()
      : AuthSessionMother.aPlayer();
  }

  protected theResult(): RegisterResult {
    if (this.outcome === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (result) => result,
    );
  }

  private theServer(): RecordingAuthServer {
    if (this.server === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.server;
  }
}

/**
 * Testing API: the player or admin logs in (CU-11). The app allows players
 * unless `givenTheAppAllows` says otherwise; the account is a player unless
 * `givenAnAdminAccount`.
 */
export class LoginTestAPI extends AccountFormTestAPI<'invalid-credentials'> {
  private allowed: readonly AuthRole[] = ['player'];

  givenTheAppAllows(...roles: AuthRole[]): this {
    this.allowed = roles;
    return this;
  }

  givenAPlayerAccount(): this {
    this.account = 'player';
    return this;
  }

  givenAnAdminAccount(): this {
    this.account = 'admin';
    return this;
  }

  givenTheServerRefusesTheCredentials(): this {
    this.refusal = 'invalid-credentials';
    return this;
  }

  async whenTheyLogIn(): Promise<this> {
    this.server = new RecordingAuthServer(
      this.refusal === null
        ? { status: 'authenticated', session: this.theAccountSession() }
        : { status: this.refusal },
      { status: 'unavailable' },
    );
    this.outcome = await new LoginUseCase(
      this.server,
      this.allowed,
      this.sessions,
      this.events,
    ).execute(this.theForm());
    return this;
  }

  thenItIsForbidden(): this {
    expect(this.theResult()).toEqual({ status: 'forbidden' });
    return this;
  }
}

/** Testing API: a guest creates an account (CU-10). */
export class RegisterUserTestAPI extends AccountFormTestAPI<'username-taken'> {
  givenTheUsernameIsTaken(): this {
    this.refusal = 'username-taken';
    return this;
  }

  async whenThePlayerRegisters(): Promise<this> {
    this.server = new RecordingAuthServer(
      { status: 'unavailable' },
      this.refusal === null
        ? { status: 'authenticated', session: this.theAccountSession() }
        : { status: this.refusal },
    );
    this.outcome = await new RegisterUserUseCase(
      this.server,
      this.sessions,
      this.events,
    ).execute(this.theForm());
    return this;
  }
}
