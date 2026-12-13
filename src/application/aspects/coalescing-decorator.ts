import type { Either } from '../common/either';
import type { AsyncCommandService } from '../use-cases/use-case';

/**
 * Decorator (`<<aspect>>`, Mark Seemann Ch. 10): lets only one run of a
 * command without input happen at a time. A call that arrives while it runs
 * starts nothing new: it gets the running result, and one more pass runs at
 * the end, so work queued meanwhile is not missed. Used around the progress
 * sync, so several games finished offline share one retry cycle instead of
 * each starting its own (CU-12 A1).
 *
 * A call that overlaps a run either joins it, and then the run reads its
 * request before it ends, or starts a new run; never in between (#330). The
 * run reads `again` for the last time and stops being `active` in the same
 * synchronous step, so no call can land after the last read and still get
 * the finished result. `active` is a flag apart from the run's promise: a use
 * case that throws at once ends the run before `execute` stores the promise,
 * and the flag is already off, so the next call still starts a new run.
 */
export class AsyncCoalescingCommandServiceDecorator<
  TResult,
> implements AsyncCommandService<void, TResult> {
  private running: Promise<Either<Error, TResult>> | null = null;
  private active = false;
  private again = false;

  constructor(private readonly decorate: AsyncCommandService<void, TResult>) {}

  execute(): Promise<Either<Error, TResult>> {
    if (this.active && this.running !== null) {
      this.again = true;
      return this.running;
    }
    this.active = true;
    const run = this.runUntilSettled();
    this.running = run;
    return run;
  }

  private async runUntilSettled(): Promise<Either<Error, TResult>> {
    try {
      let result: Either<Error, TResult>;
      do {
        this.again = false;
        result = await this.decorate.execute(undefined);
      } while (this.again);
      return result;
    } finally {
      this.active = false;
    }
  }
}
