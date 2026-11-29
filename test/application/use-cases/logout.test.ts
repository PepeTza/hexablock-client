import { LogoutUseCase } from '@application/use-cases/logout';
import {
  aSession,
  FakeAuthSessionStore,
} from '@test/builders/auth-test-builder';

describe('LogoutUseCase', () => {
  it('should_clear_the_session_when_logging_out', async () => {
    // Arrange
    const sessions = new FakeAuthSessionStore(aSession());

    // Act
    const outcome = await new LogoutUseCase(sessions).execute();

    // Assert
    expect(outcome.isRight()).toBe(true);
    expect(sessions.session).toBeNull();
  });
});
