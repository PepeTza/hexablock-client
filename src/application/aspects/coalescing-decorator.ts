import type { Either } from '../common/either';
import type { AsyncCommandService } from '../use-cases/use-case';

/**
 * Decorator (`<<aspect>>`, Mark Seemann Ch. 10): lets only one run of a
 * command without input happen at a time. A call that arrives while it runs
 * starts nothing new: it gets the running result, and one more pass runs at
 * the end, so work queued meanwhile is not missed. Used around the progress
 * sync, so several games finished offline share one retry cycle instead of
 * each starting its own (CU-12 A1).
 */
export class AsyncCoalescingCommandServiceDecorator<
  TResult,
> implements AsyncCommandService<void, TResult> {
  private running: Promise<Either<Error, TResult>> | null = null;
  private again = false;

  constructor(private readonly decorate: AsyncCommandService<void, TResult>) {}

  execute(): Promise<Either<Error, TResult>> {
    if (this.running !== null) {
      this.again = true;
      return this.running;
    }
    const run = this.runUntilSettled().finally(() => {
      this.running = null;
    });
    this.running = run;
    return run;
  }

  private async runUntilSettled(): Promise<Either<Error, TResult>> {
    let result: Either<Error, TResult>;
    do {
      this.again = false;
      result = await this.decorate.execute(undefined);
    } while (this.again);
    return result;
  }
}
