import type { Either } from '@application/common/either';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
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

describe('RegisterUserUseCase', () => {
  it('should_save_the_session_when_registration_succeeds', async () => {
    // Arrange
    const session = aSession();
    const sessions = new FakeAuthSessionStore();
    const register = new RegisterUserUseCase(
      new FakeAuthService(undefined, { status: 'authenticated', session }),
      sessions,
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await register.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'authenticated', session });
    expect(sessions.session).toEqual(session);
  });

  it('should_return_username_taken_when_the_server_reports_a_conflict', async () => {
    // Arrange
    const sessions = new FakeAuthSessionStore();
    const register = new RegisterUserUseCase(
      new FakeAuthService(undefined, { status: 'username-taken' }),
      sessions,
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(await register.execute(VALID_CREDENTIALS));

    // Assert
    expect(result).toEqual({ status: 'username-taken' });
    expect(sessions.session).toBeNull();
  });

  it('should_reject_without_calling_the_server_when_the_format_is_invalid', async () => {
    // Arrange
    const auth = new FakeAuthService();
    const register = new RegisterUserUseCase(
      auth,
      new FakeAuthSessionStore(),
      new FakeEventBus(),
    );

    // Act
    const result = expectRight(
      await register.execute({ username: 'ab', password: 'short' }),
    );

    // Assert
    expect(result).toEqual({
      status: 'invalid-input',
      issues: [
        { field: 'username', rule: 'length' },
        { field: 'password', rule: 'length' },
      ],
    });
    expect(auth.calls).toHaveLength(0);
  });

  it('should_publish_session_started_when_registration_succeeds', async () => {
    // Arrange
    const events = new FakeEventBus();
    const register = new RegisterUserUseCase(
      new FakeAuthService(undefined, {
        status: 'authenticated',
        session: aSession({ userId: 'user-7' }),
      }),
      new FakeAuthSessionStore(),
      events,
    );

    // Act
    await register.execute(VALID_CREDENTIALS);

    // Assert
    expect(events.published).toEqual([
      { type: 'SessionStarted', userId: 'user-7' },
    ]);
  });
});
