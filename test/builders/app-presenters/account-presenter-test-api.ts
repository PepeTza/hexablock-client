import { AccountPresenter } from '@adapters/presentation/account/account-presenter';
import type {
  AccountFormFeedback,
  AccountStatus,
  AccountViewModel,
  LogoutFeedback,
} from '@adapters/presentation/account/account-view-model';
import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import type {
  Credentials,
  RegisterResult,
} from '@application/ports/auth-service';
import { LoginUseCase } from '@application/use-cases/login';
import {
  type LogoutCommand,
  type LogoutResult,
  LogoutUseCase,
} from '@application/use-cases/logout';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import { SubmitPendingScoresUseCase } from '@application/use-cases/submit-pending-scores';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { CredentialField } from '@domain/account/credential-policy';
import type { Language } from '@domain/settings/language';

import { RecordingAuthServer } from '../account/recording-auth-server';
import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { RecordingEventBus } from '../fakes/recording-event-bus';
import { RecordingLogger } from '../fakes/recording-logger';
import { PendingScoreMother } from '../score-submission/pending-score-mother';
import { ChangingLanguageMidRequest } from './changing-language-mid-request';
import { aFailingUseCase, type UseCaseFailure } from './failing-use-case';

type Form = AsyncCommandService<Credentials, RegisterResult>;
type Logout = AsyncCommandService<LogoutCommand, LogoutResult>;

/**
 * Testing API: the account screen's presenter (CU-10, CU-11, HU30). `given`
 * records the stored session, what the player types, how the server and
 * the phone answer, and whether the language changes during a request;
 * the first `when` builds the presenter, in English, on the real log-in,
 * register and log-out use cases (the log-out sends queued scores to
 * `InMemoryScoreServer`) and every `when` after it acts on the same one;
 * `then` reads what the presenter returned and the fakes.
 */
export class AccountPresenterTestAPI {
  private session: SessionState = 'active';
  private sessionUnreadable = false;
  private username = 'test_player';
  private password = 'synthetic-password';
  private credentialsRefused = false;
  private formFailure: UseCaseFailure | null = null;
  private logoutFailure: UseCaseFailure | null = null;
  private online = true;
  private queuedScore = false;
  private midRequestLanguage: Language | null = null;
  private readonly texts = new LanguageTexts('en');
  private readonly scores = new InMemoryPendingScoreStore();
  private sessions: InMemoryAuthSessionStore | undefined;
  private current: AccountPresenter | undefined;
  private shown: AccountViewModel[] = [];
  private form: AccountFormFeedback | undefined;
  private logout: LogoutFeedback | undefined;

  // GIVEN
  givenTheStoredSessionIs(state: Exclude<SessionState, 'active'>): this {
    this.session = state;
    return this;
  }

  /** Reading the phone's secure storage fails. */
  givenTheStoredSessionCannotBeRead(): this {
    this.sessionUnreadable = true;
    return this;
  }

  givenTheUsername(username: string): this {
    this.username = username;
    return this;
  }

  givenThePassword(password: string): this {
    this.password = password;
    return this;
  }

  givenTheServerRefusesTheCredentials(): this {
    this.credentialsRefused = true;
    return this;
  }

  /** Logging in and registering break, instead of reaching the server. */
  givenTheFormRequestFails(failure: UseCaseFailure): this {
    this.formFailure = failure;
    return this;
  }

  givenLoggingOutFails(failure: UseCaseFailure): this {
    this.logoutFailure = failure;
    return this;
  }

  /** The server cannot be reached: every queued score is "try later". */
  givenTheServerIsOffline(): this {
    this.online = false;
    return this;
  }

  givenAQueuedScore(): this {
    this.queuedScore = true;
    return this;
  }

  /** The player switches the language while a request is running (HU06). */
  givenTheLanguageChangesDuringTheRequestTo(language: Language): this {
    this.midRequestLanguage = language;
    return this;
  }

  // WHEN
  async whenTheScreenLoads(): Promise<this> {
    const presenter = await this.presenter();
    this.shown.push(await presenter.load());
    return this;
  }

  /** The player switches the language from Settings. */
  async whenTheLanguageChangesTo(language: Language): Promise<this> {
    await this.presenter();
    this.texts.use(language);
    return this;
  }

  async whenThePlayerLogsIn(): Promise<this> {
    const presenter = await this.presenter();
    this.form = await presenter.login(this.theCredentials());
    return this;
  }

  async whenThePlayerRegisters(): Promise<this> {
    const presenter = await this.presenter();
    this.form = await presenter.register(this.theCredentials());
    return this;
  }

  async whenThePlayerLogsOut(): Promise<this> {
    const presenter = await this.presenter();
    this.logout = await presenter.logout();
    return this;
  }

  /** The player accepted losing what could not be sent (CU-11 A3). */
  async whenThePlayerConfirmsTheLogOut(): Promise<this> {
    const presenter = await this.presenter();
    this.logout = await presenter.confirmLogout();
    return this;
  }

  // THEN
  /** What the screen showed the last time it loaded. */
  thenTheAccountShows(status: AccountStatus, headline: string): this {
    expect(this.shown.at(-1)).toEqual({ status, headline });
    return this;
  }

  /** The headline of every load, in order. */
  thenTheHeadlinesAre(...headlines: string[]): this {
    this.theSessions();
    expect(this.shown.map(({ headline }) => headline)).toEqual(headlines);
    return this;
  }

  thenTheFormCloses(): this {
    expect(this.form).toEqual({ done: true, message: null, fieldErrors: {} });
    return this;
  }

  /** The form stays open with this message and no field marked. */
  thenTheFormShows(message: string): this {
    expect(this.form).toEqual({ done: false, message, fieldErrors: {} });
    return this;
  }

  /** The form stays open with only `field` marked, with `message`. */
  thenTheFieldShows(field: CredentialField, message: string): this {
    expect(this.form?.done).toBe(false);
    expect(this.form?.fieldErrors).toEqual({ [field]: message });
    return this;
  }

  thenThePlayerIsWarned(warning: string): this {
    expect(this.logout).toEqual({ status: 'confirm', warning });
    return this;
  }

  thenThePlayerIsBackToGuest(): this {
    expect(this.logout).toEqual({
      status: 'done',
      account: { status: 'guest', headline: 'Playing as a guest' },
    });
    return this;
  }

  /** The log-out failed: the screen shows the account it reloads and why. */
  thenTheLogoutFails(account: AccountViewModel, message: string): this {
    expect(this.logout).toEqual({ status: 'failed', account, message });
    return this;
  }

  /** The phone still keeps the session it had before the test. */
  thenTheSessionIsKept(): this {
    expect(this.theSessions().stored()).toEqual(storedSessionFor(this.session));
    return this;
  }

  thenNoSessionIsKept(): this {
    expect(this.theSessions().stored()).toBeNull();
    return this;
  }

  async thenTheQueuedScoreIsKept(): Promise<this> {
    this.theSessions();
    expect(await this.scores.list()).toEqual([
      PendingScoreMother.aScoreOfThePlayer(),
    ]);
    return this;
  }

  /** Builds the presenter the first time a `when` runs. */
  private async presenter(): Promise<AccountPresenter> {
    if (this.current !== undefined) return this.current;
    const sessions = new InMemoryAuthSessionStore(
      storedSessionFor(this.session),
    );
    if (this.sessionUnreadable)
      sessions.failLoadingWith(new Error('keychain locked'));
    if (this.queuedScore)
      await this.scores.add(PendingScoreMother.aScoreOfThePlayer());
    this.sessions = sessions;
    this.current = new AccountPresenter({
      login: this.duringTheRequest(this.theLogin(sessions)),
      register: this.duringTheRequest(this.theRegistration(sessions)),
      logout: this.duringTheRequest(this.theLogout(sessions)),
      sessions,
      clock: { now: () => NOW },
      texts: this.texts,
    });
    return this.current;
  }

  private theLogin(sessions: InMemoryAuthSessionStore): Form {
    if (this.formFailure !== null) return aFailingUseCase(this.formFailure);
    return new LoginUseCase(
      this.theServer(),
      ['player'],
      sessions,
      new RecordingEventBus(),
    );
  }

  private theRegistration(sessions: InMemoryAuthSessionStore): Form {
    if (this.formFailure !== null) return aFailingUseCase(this.formFailure);
    return new RegisterUserUseCase(
      this.theServer(),
      sessions,
      new RecordingEventBus(),
    );
  }

  private theServer(): RecordingAuthServer {
    const session = AuthSessionMother.aPlayer();
    return new RecordingAuthServer(
      this.credentialsRefused
        ? { status: 'invalid-credentials' }
        : { status: 'authenticated', session },
      { status: 'authenticated', session },
    );
  }

  private theLogout(sessions: InMemoryAuthSessionStore): Logout {
    if (this.logoutFailure !== null) return aFailingUseCase(this.logoutFailure);
    const account = AuthSessionMother.aPlayer();
    return new LogoutUseCase({
      sessions,
      sendQueued: [
        new SubmitPendingScoresUseCase({
          pending: this.scores,
          api: new InMemoryScoreServer(account.accessToken, [
            this.online ? 'accepted' : 'retry-later',
          ]),
          sessions,
          clock: { now: () => NOW },
          logger: new RecordingLogger(),
        }),
      ],
      localData: [this.scores, new InMemoryProgressRepository()],
    });
  }

  private duringTheRequest<TCommand, TResult>(
    useCase: AsyncCommandService<TCommand, TResult>,
  ): AsyncCommandService<TCommand, TResult> {
    if (this.midRequestLanguage === null) return useCase;
    return new ChangingLanguageMidRequest(
      useCase,
      this.texts,
      this.midRequestLanguage,
    );
  }

  private theCredentials(): Credentials {
    return { username: this.username, password: this.password };
  }

  /** The session store a `when` built; a `then` without a `when` fails. */
  private theSessions(): InMemoryAuthSessionStore {
    expect(this.sessions).toBeDefined();
    if (this.sessions === undefined) throw new Error('No when ran');
    return this.sessions;
  }
}
