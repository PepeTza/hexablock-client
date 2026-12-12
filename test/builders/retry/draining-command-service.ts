import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** Fake: a use case that answers how much work is still left, one item fewer each run. */
export class DrainingCommandService implements AsyncCommandService<
  void,
  number
> {
  private runs = 0;

  constructor(private left: number) {}

  execute(): Promise<Either<Error, number>> {
    this.runs += 1;
    const now = this.left;
    this.left = Math.max(0, this.left - 1);
    return Promise.resolve(Either.right(now));
  }

  runCount(): number {
    return this.runs;
  }
}
