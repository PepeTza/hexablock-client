import { Either } from '@application/common/either';
import type { SyncProgressReport } from '@application/use-cases/sync-progress';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** Fake: the progress sync, which only keeps how many times it was started. */
export class RecordingSync implements AsyncCommandService<
  void,
  SyncProgressReport
> {
  private runs = 0;

  execute(): Promise<Either<Error, SyncProgressReport>> {
    this.runs += 1;
    return Promise.resolve(
      Either.right({ synced: 0, dropped: 0, kept: 0, unreachable: 0 }),
    );
  }

  timesStarted(): number {
    return this.runs;
  }
}
