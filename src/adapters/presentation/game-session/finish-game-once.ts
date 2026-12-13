import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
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
    unlockedLevelId: null,
    saveFailed: true,
  };
}

/**
 * Runs CU-07 at most once when saving succeeds, while allowing retries when the
 * command returns `Left`, rejects, or finishes with `saveFailed: true`.
 */
export class FinishGameOnce {
  private pending: Promise<Either<Error, FinishGameOutput>> | null = null;

  constructor(
    private readonly finishGame: AsyncCommandService<
      FinishedGameSummary,
      FinishGameOutput
    >,
  ) {}

  execute(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    if (this.pending !== null) {
      return this.pending;
    }
    const attempt = this.finishGame
      .execute(summary)
      .then((outcome) => {
        if (outcome.isLeft() || outcome.value.saveFailed) {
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
