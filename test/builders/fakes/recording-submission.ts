import { Either } from '@application/common/either';
import type { SubmitPendingScoresReport } from '@application/use-cases/submit-pending-scores';
import type { AsyncCommandService } from '@application/use-cases/use-case';

/** How a submission ends once started. */
export type SubmissionEnd = 'finishes' | 'hangs' | 'throws';

/**
 * Fake: the score submission, which keeps how many times it was started. It
 * can finish, never finish (a server that hangs) or throw.
 */
export class RecordingSubmission implements AsyncCommandService<
  void,
  SubmitPendingScoresReport
> {
  private runs = 0;

  constructor(private readonly end: SubmissionEnd = 'finishes') {}

  execute(): Promise<Either<Error, SubmitPendingScoresReport>> {
    this.runs += 1;
    if (this.end === 'hangs') return new Promise(() => undefined);
    if (this.end === 'throws')
      return Promise.reject(new Error('unexpected submission failure'));
    return Promise.resolve(Either.right({ sent: 0, dropped: 0, kept: 0 }));
  }

  timesStarted(): number {
    return this.runs;
  }
}
