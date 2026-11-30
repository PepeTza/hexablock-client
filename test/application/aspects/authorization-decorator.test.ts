import { AsyncAuthorizationCommandServiceDecorator } from '@application/aspects/authorization-decorator';
import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { FakeSessionProvider } from '@test/builders/use-case-test-builder';

class RecordingService implements AsyncCommandService<string, string> {
  readonly calls: string[] = [];

  execute(command: string): Promise<Either<Error, string>> {
    this.calls.push(command);
    return Promise.resolve(Either.right(`ok:${command}`));
  }
}

describe('AsyncAuthorizationCommandServiceDecorator', () => {
  it('should_return_the_denied_result_without_running_the_use_case_when_there_is_no_session', async () => {
    // Arrange
    const inner = new RecordingService();
    const decorated = new AsyncAuthorizationCommandServiceDecorator(
      inner,
      new FakeSessionProvider(false),
      (command) => `denied:${command}`,
    );

    // Act
    const outcome = await decorated.execute('hexa-lines');

    // Assert
    expect(inner.calls).toEqual([]);
    expect(outcome.isRight() && outcome.value).toBe('denied:hexa-lines');
  });

  it('should_run_the_use_case_when_the_session_is_active', async () => {
    // Arrange
    const inner = new RecordingService();
    const decorated = new AsyncAuthorizationCommandServiceDecorator(
      inner,
      new FakeSessionProvider(true),
      () => 'denied',
    );

    // Act
    const outcome = await decorated.execute('hexa-lines');

    // Assert
    expect(inner.calls).toEqual(['hexa-lines']);
    expect(outcome.isRight() && outcome.value).toBe('ok:hexa-lines');
  });
});
