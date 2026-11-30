import type { Either } from '../common/either';
import type { IDelay } from '../ports/delay';
import type { AsyncCommandService } from '../use-cases/use-case';

/**
 * When and how long to wait before trying again. `waitsMs` is data, one wait
 * per retry, so the schedule changes without touching the aspect.
 */
export interface RetryPolicy<TResult> {
  readonly waitsMs: readonly number[];
  shouldRetry(result: Either<Error, TResult>): boolean;
}

/**
 * Decorator (`<<aspect>>`, Mark Seemann Ch. 10, ADR-06): runs the wrapped
 * use case again while its result asks for it, waiting longer each time
 * (CU-12 A1, statement 3.5: exception handling with retries). After the last
 * wait it returns the last result; the use case's own queue keeps what is
 * left for its next trigger. The use case never knows it is retried, and the
 * condition is injected, so no result type is inspected here.
 */
export class AsyncRetryCommandServiceDecorator<
  TCommand,
  TResult = void,
> implements AsyncCommandService<TCommand, TResult> {
  constructor(
    private readonly decorate: AsyncCommandService<TCommand, TResult>,
    private readonly delay: IDelay,
    private readonly policy: RetryPolicy<TResult>,
  ) {}

  async execute(command: TCommand): Promise<Either<Error, TResult>> {
    let result = await this.decorate.execute(command);
    for (const waitMs of this.policy.waitsMs) {
      if (!this.policy.shouldRetry(result)) return result;
      await this.delay.wait(waitMs);
      result = await this.decorate.execute(command);
    }
    return result;
  }
}
