import { AccountPresenter } from '@adapters/presentation/account/account-presenter';
import { Either } from '@application/common/either';
import type {
  AuthSession,
  LoginResult,
  RegisterResult,
} from '@application/ports/auth-service';
import { LoginUseCase } from '@application/use-cases/login';
import {
  type LogoutCommand,
  type LogoutResult,
  LogoutUseCase,
} from '@application/use-cases/logout';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import {
  aSession,
  FakeAuthService,
  FakeAuthSessionStore,
  FakeEventBus,
  NOW,
  VALID_CREDENTIALS,
} from '@test/builders/auth-test-builder';
import {
  englishTexts,
  spanishTexts,
} from '@test/builders/language-test-builder';
import { aLogoutScenario } from '@test/builders/logout-test-builder';

/** A logout with nothing queued and no local data, for the other tests. */
function plainLogout(sessions: FakeAuthSessionStore) {
  return new LogoutUseCase({ sessions, sendQueued: [], localData: [] });
}

/** The presenter around a logout scenario (CU-11, RN-42). */
async function presenterLoggingOut(
  scenario: ReturnType<typeof aLogoutScenario>,
) {
  const { logout, sessions, scores } = await scenario.build();
  const failing: AsyncCommandService<
    { readonly username: string; readonly password: string },
    RegisterResult
  > = {
    execute: () =>
      Promise.resolve(Either.left<Error, RegisterResult>(new Error('unused'))),
  };
  const presenter = new AccountPresenter({
    login: failing,
    register: failing,
    logout,
    sessions,
    clock: { now: () => NOW },
    texts: englishTexts(),
  });
  return { presenter, sessions, scores };
}

function presenterWith(
  options: {
    readonly session?: AuthSession | null;
    readonly loginResult?: LoginResult;
  } = {},
) {
  const sessions = new FakeAuthSessionStore(options.session ?? null);
  const auth = new FakeAuthService(options.loginResult);
  const presenter = new AccountPresenter({
    texts: englishTexts(),
    login: new LoginUseCase(
      auth,
      ['player', 'admin'],
      sessions,
      new FakeEventBus(),
    ),
    register: new RegisterUserUseCase(auth, sessions, new FakeEventBus()),
    logout: plainLogout(sessions),
    sessions,
    clock: { now: () => NOW },
  });
  return { presenter, sessions };
}

/**
 * A presenter whose use cases switch the language to Spanish while they run,
 * as a player who opens Settings during a slow request (HU06).
 */
function presenterSwitchingLanguageDuringRequests() {
  const texts = englishTexts();
  const sessions = new FakeAuthSessionStore(aSession());
  const failingLogin: AsyncCommandService<
    { readonly username: string; readonly password: string },
    RegisterResult
  > = {
    execute: () => {
      texts.use('es');
      return Promise.resolve(
        Either.left<Error, RegisterResult>(new Error('offline')),
      );
    },
  };
  const logoutNeedingConfirmation: AsyncCommandService<
    LogoutCommand,
    LogoutResult
  > = {
    execute: () => {
      texts.use('es');
      return Promise.resolve(
        Either.right<LogoutResult, Error>({
          status: 'confirmation-required',
          unsent: 1,
        }),
      );
    },
  };
  const presenter = new AccountPresenter({
    texts,
    login: failingLogin,
    register: failingLogin,
    logout: logoutNeedingConfirmation,
    sessions,
    clock: { now: () => NOW },
  });
  return { presenter, spanish: spanishTexts().messages() };
}

describe('AccountPresenter', () => {
  it('should_show_the_username_when_a_session_exists', async () => {
    // Arrange
    const { presenter } = presenterWith({ session: aSession() });

    // Act
    const viewModel = await presenter.load();

    // Assert
    expect(viewModel).toEqual({
      status: 'logged-in',
      headline: 'Logged in as test_player',
    });
  });

  it('should_show_guest_when_no_session_exists', async () => {
    // Arrange
    const { presenter } = presenterWith();

    // Act
    const viewModel = await presenter.load();

    // Assert
    expect(viewModel.status).toBe('guest');
  });

  it('should_show_session_expired_when_the_stored_session_has_expired', async () => {
    // Arrange
    const { presenter, sessions } = presenterWith({
      session: aSession({ expiresAt: NOW - 1 }),
    });

    // Act
    const viewModel = await presenter.load();

    // Assert
    expect(viewModel.status).toBe('expired');
    expect(sessions.session).not.toBeNull();
  });

  it('should_show_a_fixed_message_when_the_server_rejects_the_login', async () => {
    // Arrange
    const { presenter } = presenterWith({
      loginResult: { status: 'invalid-credentials' },
    });

    // Act
    const feedback = await presenter.login(VALID_CREDENTIALS);

    // Assert
    expect(feedback).toEqual({
      done: false,
      message: 'Invalid username or password.',
      fieldErrors: {},
    });
  });

  it('should_mark_the_field_when_the_input_is_invalid', async () => {
    // Arrange
    const { presenter } = presenterWith();

    // Act
    const feedback = await presenter.register({
      ...VALID_CREDENTIALS,
      username: 'no spaces',
    });

    // Assert
    expect(feedback.done).toBe(false);
    expect(feedback.fieldErrors).toEqual({
      username: 'Use only letters, digits and _.',
    });
  });

  it('should_show_a_generic_message_when_the_use_case_returns_left', async () => {
    // Arrange
    const sessions = new FakeAuthSessionStore();
    const failing = {
      execute: () =>
        Promise.resolve(Either.left<Error, RegisterResult>(new Error('x'))),
    };
    const presenter = new AccountPresenter({
      texts: englishTexts(),
      login: failing,
      register: failing,
      logout: plainLogout(sessions),
      sessions,
      clock: { now: () => NOW },
    });

    // Act
    const feedback = await presenter.login(VALID_CREDENTIALS);

    // Assert
    expect(feedback).toEqual({
      done: false,
      message: 'Something went wrong. Try again.',
      fieldErrors: {},
    });
  });

  it('should_return_to_guest_when_logging_out', async () => {
    // Arrange
    const { presenter } = presenterWith({ session: aSession() });

    // Act
    const feedback = await presenter.logout();

    // Assert
    expect(feedback.status === 'done' && feedback.account.status).toBe('guest');
  });

  it('should_warn_before_losing_data_when_logging_out_offline_with_queued_data', async () => {
    // Arrange
    const { presenter } = await presenterLoggingOut(
      aLogoutScenario().offline().withQueuedScore(),
    );

    // Act
    const feedback = await presenter.logout();

    // Assert
    expect(feedback).toEqual({
      status: 'confirm',
      warning:
        'Some of your progress or scores could not be sent. If you log out now, they will be lost.',
    });
  });

  it('should_keep_the_session_and_queued_data_when_the_first_logout_attempt_is_offline', async () => {
    // Arrange
    const { presenter, scores } = await presenterLoggingOut(
      aLogoutScenario().offline().withQueuedScore(),
    );
    await presenter.logout();

    // Act: cancelling only hides the warning, so the screen reloads.
    const viewModel = await presenter.load();

    // Assert
    expect(viewModel.status).toBe('logged-in');
    expect(await scores.list()).toHaveLength(1);
  });

  it('should_show_a_message_and_stay_logged_in_when_logging_out_fails', async () => {
    // Arrange
    const { presenter } = await presenterLoggingOut(
      aLogoutScenario().withFailingErase(),
    );

    // Act
    const feedback = await presenter.logout();

    // Assert
    expect(feedback).toEqual({
      status: 'failed',
      account: { status: 'logged-in', headline: 'Logged in as test_player' },
      message: 'Something went wrong. Try again.',
    });
  });

  it('should_return_to_guest_when_the_player_confirms_the_warning', async () => {
    // Arrange
    const { presenter, sessions } = await presenterLoggingOut(
      aLogoutScenario().offline().withQueuedScore(),
    );
    await presenter.logout();

    // Act
    const feedback = await presenter.confirmLogout();

    // Assert
    expect(feedback.status === 'done' && feedback.account.status).toBe('guest');
    expect(sessions.session).toBeNull();
  });
});

describe('AccountPresenter in another language', () => {
  it('should_show_the_headline_in_the_new_language_when_the_language_changes', async () => {
    // Arrange
    const texts = englishTexts();
    const sessions = new FakeAuthSessionStore(aSession());
    const presenter = new AccountPresenter({
      texts,
      login: new LoginUseCase(
        new FakeAuthService(),
        ['player'],
        sessions,
        new FakeEventBus(),
      ),
      register: new RegisterUserUseCase(
        new FakeAuthService(),
        sessions,
        new FakeEventBus(),
      ),
      logout: plainLogout(sessions),
      sessions,
      clock: { now: () => NOW },
    });
    const before = await presenter.load();

    // Act
    texts.use('es');
    const after = await presenter.load();

    // Assert
    expect(before.headline).toBe('Logged in as test_player');
    expect(after.headline).toBe('Sesión iniciada como test_player');
  });
  it('should_return_the_warning_in_the_new_language_when_the_language_changes_during_logout', async () => {
    // Arrange
    const { presenter, spanish } = presenterSwitchingLanguageDuringRequests();

    // Act
    const feedback = await presenter.logout();

    // Assert
    expect(feedback).toEqual({
      status: 'confirm',
      warning: spanish.account.unsentDataWarning,
    });
  });

  it('should_return_the_message_in_the_new_language_when_the_language_changes_during_login', async () => {
    // Arrange
    const { presenter, spanish } = presenterSwitchingLanguageDuringRequests();

    // Act
    const feedback = await presenter.login(VALID_CREDENTIALS);

    // Assert
    expect(feedback.message).toBe(spanish.common.unexpected);
  });
});
