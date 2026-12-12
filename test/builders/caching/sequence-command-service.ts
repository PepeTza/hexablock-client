import { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** What one run of the cached use case answers. */
export interface CachedAnswer {
  readonly cacheable: boolean;
  readonly run: number;
}

/** How each run ends: a cacheable answer, one the policy rejects, or a failure. */
export type RunEnd = 'cacheable' | 'not-cacheable' | 'fails';

/** Fake: a use case whose runs end as scripted; any run past the script is cacheable. */
export class SequenceCommandService implements AsyncCommandService<
  string,
  CachedAnswer
> {
  private runs = 0;

  constructor(private readonly ends: readonly RunEnd[]) {}

  execute(): Promise<Either<Error, CachedAnswer>> {
    const end = this.ends[this.runs] ?? 'cacheable';
    this.runs += 1;
    if (end === 'fails') {
      return Promise.resolve(Either.left(new Error(`run ${this.runs} failed`)));
    }
    return Promise.resolve(
      Either.right({ cacheable: end === 'cacheable', run: this.runs }),
    );
  }

  runCount(): number {
    return this.runs;
  }
}
