import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';

const TURNS_TO_WAIT = 100;

async function letPromisesSettle(): Promise<void> {
  for (let turn = 0; turn < TURNS_TO_WAIT; turn++) await Promise.resolve();
}

/** Fake: a use case whose runs wait until the test releases them; each answers its run number. */
export class GatedCommandService implements AsyncCommandService<void, number> {
  private runs = 0;
  private readonly gates: (() => void)[] = [];

  execute(): Promise<Either<Error, number>> {
    this.runs += 1;
    const run = this.runs;
    return new Promise((resolve) => {
      this.gates.push(() => resolve(Either.right(run)));
    });
  }

  /** Lets the oldest waiting run finish, if one starts soon; then lets the callers see it. */
  async releaseTheWaitingRun(): Promise<void> {
    for (let turn = 0; turn < TURNS_TO_WAIT && this.gates.length === 0; turn++)
      await Promise.resolve();
    this.gates.shift()?.();
    await letPromisesSettle();
  }

  /**
   * Lets the oldest waiting run finish, once one starts, without waiting for
   * the callers: the test decides how many turns pass next.
   */
  async releaseTheWaitingRunAtOnce(): Promise<void> {
    for (let turn = 0; turn < TURNS_TO_WAIT && this.gates.length === 0; turn++)
      await Promise.resolve();
    this.gates.shift()?.();
  }

  runCount(): number {
    return this.runs;
  }
}
