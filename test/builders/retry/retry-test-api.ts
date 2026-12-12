import type { Either } from '@application/common/either';
import { AsyncRetryCommandServiceDecorator } from '@application/aspects/retry-decorator';

import { DrainingCommandService } from './draining-command-service';
import { RecordingDelay } from './recording-delay';

/** The waits of the retry policy, growing after each run that leaves work. */
export const RETRY_WAITS_MS = [2000, 4000, 8000] as const;

/**
 * Testing API: the retry aspect. `given` says how much work the use case has
 * left; `when` runs it through the retry decorator, which retries while work
 * is left; `then` checks the waits, the runs and the last answer.
 */
export class RetryTestAPI {
  private workLeft = 0;
  private useCase = new DrainingCommandService(0);
  private delay = new RecordingDelay();
  private outcome: Either<Error, number> | undefined;

  givenTheUseCaseFinishesAtOnce(): this {
    this.workLeft = 0;
    return this;
  }

  givenTheUseCaseLeavesWorkForRuns(runs: number): this {
    this.workLeft = runs;
    return this;
  }

  async whenTheUseCaseRuns(): Promise<this> {
    this.useCase = new DrainingCommandService(this.workLeft);
    this.delay = new RecordingDelay();
    this.outcome = await new AsyncRetryCommandServiceDecorator(
      this.useCase,
      this.delay,
      {
        waitsMs: RETRY_WAITS_MS,
        shouldRetry: (result) => result.isRight() && result.value > 0,
      },
    ).execute(undefined);
    return this;
  }

  thenItWaitedMs(waits: readonly number[]): this {
    expect(this.delay.waits()).toEqual(waits);
    return this;
  }

  thenTheUseCaseRanTimes(times: number): this {
    expect(this.useCase.runCount()).toBe(times);
    return this;
  }

  thenTheWorkLeftIs(items: number): this {
    expect(
      this.outcome?.fold(
        () => null,
        (value) => value,
      ),
    ).toBe(items);
    return this;
  }
}
