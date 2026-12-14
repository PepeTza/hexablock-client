import type { Either } from '@application/common/either';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/**
 * Fallback result shown when `FinishGame` itself returned `Left` or rejected,
 * so the player still sees the score, reason and seed of the game they played.
 */
export function unsavedFinishOutput(
  summary: FinishedGameSummary,
): FinishGameOutput {
  return {
    score: summary.score,
    seed: summary.seed,
    reason: summary.reason,
    isNewRecord: false,
    stars: null,
    nextLevelId: null,
    unlockedLevelId: null,
    saveFailed: true,
  };
}

/**
 * Runs CU-07 at most once when saving succeeds, while allowing retries when the
 * command returns `Left`, rejects, or finishes with `saveFailed: true`. After a
 * `saveFailed` outcome, retries pass `retrySave: true` so local saving is
 * retried without duplicating score submission or end-of-game events.
 */
export class FinishGameOnce {
  private pending: Promise<Either<Error, FinishGameOutput>> | null = null;
  private retrySave = false;

  constructor(
    private readonly finishGame: AsyncCommandService<
      FinishGameCommand,
      FinishGameOutput
    >,
  ) {}

  execute(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    if (this.pending !== null) {
      return this.pending;
    }
    const command: FinishGameCommand = this.retrySave
      ? { ...summary, retrySave: true }
      : summary;
    const attempt = this.finishGame
      .execute(command)
      .then((outcome) => {
        if (outcome.isLeft()) {
          this.pending = null;
        } else if (outcome.value.saveFailed) {
          this.retrySave = true;
          this.pending = null;
        }
        return outcome;
      })
      .catch((error: unknown) => {
        this.pending = null;
        throw error;
      });
    this.pending = attempt;
    return attempt;
  }
}
