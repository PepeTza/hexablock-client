import { AccountPresenter } from '@adapters/presentation/account/account-presenter';
import { Either } from '@application/common/either';
import type {
  AuthSession,
  LoginResult,
  RegisterResult,
} from '@application/ports/auth-service';
import { LoginUseCase } from '@application/use-cases/login';
import { LogoutUseCase } from '@application/use-cases/logout';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import {
  aSession,
  FakeAuthService,
  FakeAuthSessionStore,
  FakeEventBus,
  NOW,
  VALID_CREDENTIALS,
} from '@test/builders/auth-test-builder';

function presenterWith(
  options: {
    readonly session?: AuthSession | null;
    readonly loginResult?: LoginResult;
  } = {},
) {
  const sessions = new FakeAuthSessionStore(options.session ?? null);
  const auth = new FakeAuthService(options.loginResult);
  const presenter = new AccountPresenter({
    login: new LoginUseCase(
      auth,
      ['player', 'admin'],
      sessions,
      new FakeEventBus(),
    ),
    register: new RegisterUserUseCase(auth, sessions, new FakeEventBus()),
    logout: new LogoutUseCase(sessions),
    sessions,
    clock: { now: () => NOW },
  });
  return { presenter, sessions };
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
      login: failing,
      register: failing,
      logout: new LogoutUseCase(sessions),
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
    const viewModel = await presenter.logout();

    // Assert
    expect(viewModel.status).toBe('guest');
  });
});
