import { AsyncRetryCommandServiceDecorator } from '@application/aspects/retry-decorator';
import { Either } from '@application/common/either';
import type { IDelay } from '@application/ports/delay';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** Records each wait instead of waiting. */
class RecordingDelay implements IDelay {
  readonly waits: number[] = [];

  wait(ms: number): Promise<void> {
    this.waits.push(ms);
    return Promise.resolve();
  }
}

/** Answers with how many items are still left, one fewer each run. */
class DrainingService implements AsyncCommandService<void, number> {
  runs = 0;

  constructor(private left: number) {}

  execute(): Promise<Either<Error, number>> {
    this.runs += 1;
    const now = this.left;
    this.left = Math.max(0, this.left - 1);
    return Promise.resolve(Either.right(now));
  }
}

function aRetry(service: DrainingService, delay: RecordingDelay) {
  return new AsyncRetryCommandServiceDecorator(service, delay, {
    waitsMs: [2000, 4000, 8000],
    shouldRetry: (result) => result.isRight() && result.value > 0,
  });
}

describe('AsyncRetryCommandServiceDecorator', () => {
  it('should_retry_with_growing_waits_when_the_result_asks_for_it', async () => {
    // Arrange: two runs still leave work; the third one finishes it.
    const service = new DrainingService(2);
    const delay = new RecordingDelay();

    // Act
    const result = await aRetry(service, delay).execute(undefined);

    // Assert
    expect(delay.waits).toEqual([2000, 4000]);
    expect(service.runs).toBe(3);
    expect(result.isRight() && result.value).toBe(0);
  });

  it('should_stop_after_the_last_wait_when_it_keeps_failing', async () => {
    // Arrange
    const service = new DrainingService(10);
    const delay = new RecordingDelay();

    // Act
    const result = await aRetry(service, delay).execute(undefined);

    // Assert: one run plus one per wait, then the last result.
    expect(delay.waits).toEqual([2000, 4000, 8000]);
    expect(service.runs).toBe(4);
    expect(result.isRight() && result.value).toBe(7);
  });

  it('should_not_retry_when_the_result_succeeds', async () => {
    // Arrange
    const service = new DrainingService(0);
    const delay = new RecordingDelay();

    // Act
    await aRetry(service, delay).execute(undefined);

    // Assert
    expect(delay.waits).toEqual([]);
    expect(service.runs).toBe(1);
  });
});
