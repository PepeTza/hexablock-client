import { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/** Fake: records every game it is asked to finish (CU-07) and answers with success. */
export class RecordingFinishGame {
  readonly finished: FinishedGameSummary[] = [];

  execute(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    this.finished.push(summary);
    return Promise.resolve(
      Either.right({
        score: summary.score,
        seed: summary.seed,
        reason: summary.reason,
        isNewRecord: false,
        stars: null,
        unlockedLevelId: null,
        saveFailed: false,
      }),
    );
  }
}
