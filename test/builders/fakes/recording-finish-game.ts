import { Either } from '@application/common/either';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

type NextBehavior =
  | { readonly kind: 'left'; readonly error: Error }
  | { readonly kind: 'save-failed' };

/** Fake: records every game it is asked to finish (CU-07) and answers with success by default. */
export class RecordingFinishGame {
  readonly finished: FinishedGameSummary[] = [];
  private readonly scripted: NextBehavior[] = [];

  failNextWithLeft(error: Error): void {
    this.scripted.push({ kind: 'left', error });
  }

  failNextSave(): void {
    this.scripted.push({ kind: 'save-failed' });
  }

  execute(
    summary: FinishGameCommand,
  ): Promise<Either<Error, FinishGameOutput>> {
    this.finished.push(summary);
    const next = this.scripted.shift();
    if (next?.kind === 'left') {
      return Promise.resolve(Either.left(next.error));
    }
    return Promise.resolve(
      Either.right({
        score: summary.score,
        seed: summary.seed,
        reason: summary.reason,
        isNewRecord: false,
        stars: null,
        nextLevelId: null,
        unlockedLevelId: null,
        saveFailed: next?.kind === 'save-failed',
      }),
    );
  }
}
