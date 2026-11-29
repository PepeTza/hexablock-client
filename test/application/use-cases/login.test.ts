import type { Either } from '@application/common/either';
import { LoginUseCase } from '@application/use-cases/login';
import {
  aSession,
  FakeAuthService,
  FakeAuthSessionStore,
  FakeEventBus,
  VALID_CREDENTIALS,
} from '@test/builders/auth-test-builder';

function expectRight<T>(outcome: Either<Error, T>): T {
  if (outcome.isLeft()) {
    throw outcome.value;
  }
  return outcome.value;
}

describe('LoginUseCase', () => {
  it('should_return_the_session_when_the_role_is_allowed', async () => {
    // Arrange
    const session = aSession({ role: 'admin' });
    const auth = new FakeAuthService({ status: 'authenticated', session });
    const login = new LoginUseCase(
      auth,
      ['admin'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await login.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'authenticated', session });
  });

  it('should_discard_the_session_when_the_role_is_not_allowed', async () => {
    // Arrange
    const auth = new FakeAuthService({
      status: 'authenticated',
      session: aSession({ role: 'player' }),
    });
    const sessions = new FakeAuthSessionStore();
    const login = new LoginUseCase(
      auth,
      ['admin'],
      sessions,
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await login.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'forbidden' });
    expect(sessions.session).toBeNull();
  });

  it('should_accept_an_admin_when_player_and_admin_are_allowed', async () => {
    // Arrange
    const session = aSession({ role: 'admin' });
    const auth = new FakeAuthService({ status: 'authenticated', session });
    const login = new LoginUseCase(
      auth,
      ['player', 'admin'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await login.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'authenticated', session });
  });

  it('should_save_the_session_when_login_succeeds', async () => {
    // Arrange
    const session = aSession();
    const sessions = new FakeAuthSessionStore();
    const login = new LoginUseCase(
      new FakeAuthService({ status: 'authenticated', session }),
      ['player'],
      sessions,
      new FakeEventBus(),
    );

    // Act
    await login.execute(VALID_CREDENTIALS);

    // Assert
    expect(sessions.session).toEqual(session);
  });

  it('should_not_save_the_session_when_login_fails', async () => {
    // Arrange
    const sessions = new FakeAuthSessionStore();
    const login = new LoginUseCase(
      new FakeAuthService({ status: 'invalid-credentials' }),
      ['player'],
      sessions,
      new FakeEventBus(),
    );

    // Act
    await login.execute(VALID_CREDENTIALS);

    // Assert
    expect(sessions.session).toBeNull();
  });

  it('should_forward_the_failure_when_authentication_fails', async () => {
    // Arrange
    const login = new LoginUseCase(
      new FakeAuthService({ status: 'invalid-credentials' }),
      ['player'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await login.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'invalid-credentials' });
  });

  it('should_reject_without_calling_the_server_when_the_username_is_too_short', async () => {
    // Arrange
    const auth = new FakeAuthService();
    const login = new LoginUseCase(
      auth,
      ['player'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(
      await login.execute({ ...VALID_CREDENTIALS, username: 'ab' }),
    );

    // Assert
    expect(result).toEqual({
      status: 'invalid-input',
      issues: [{ field: 'username', rule: 'length' }],
    });
    expect(auth.calls).toHaveLength(0);
  });

  it('should_reject_when_the_username_has_invalid_characters', async () => {
    // Arrange
    const auth = new FakeAuthService();
    const login = new LoginUseCase(
      auth,
      ['player'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(
      await login.execute({ ...VALID_CREDENTIALS, username: 'ronald-g' }),
    );

    // Assert
    expect(result).toEqual({
      status: 'invalid-input',
      issues: [{ field: 'username', rule: 'characters' }],
    });
    expect(auth.calls).toHaveLength(0);
  });

  it('should_reject_when_the_password_exceeds_72_bytes_but_not_72_characters', async () => {
    // Arrange: 40 "ñ" are 40 characters but 80 bytes in UTF-8.
    const auth = new FakeAuthService();
    const login = new LoginUseCase(
      auth,
      ['player'],
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(
      await login.execute({ ...VALID_CREDENTIALS, password: 'ñ'.repeat(40) }),
    );

    // Assert
    expect(result).toEqual({
      status: 'invalid-input',
      issues: [{ field: 'password', rule: 'byteLength' }],
    });
    expect(auth.calls).toHaveLength(0);
  });

  it('should_publish_session_started_when_login_succeeds', async () => {
    // Arrange
    const events = new FakeEventBus();
    const login = new LoginUseCase(
      new FakeAuthService({
        status: 'authenticated',
        session: aSession({ userId: 'user-7' }),
      }),
      ['player'],
      new FakeAuthSessionStore(),
      events,
    );

    // Act
    await login.execute(VALID_CREDENTIALS);

    // Assert
    expect(events.published).toEqual([
      { type: 'SessionStarted', userId: 'user-7' },
    ]);
  });

  it('should_not_publish_session_started_when_login_fails', async () => {
    // Arrange
    const events = new FakeEventBus();
    const login = new LoginUseCase(
      new FakeAuthService({ status: 'invalid-credentials' }),
      ['player'],
      new FakeAuthSessionStore(),
      events,
    );

    // Act
    await login.execute(VALID_CREDENTIALS);

    // Assert
    expect(events.published).toEqual([]);
  });
});
