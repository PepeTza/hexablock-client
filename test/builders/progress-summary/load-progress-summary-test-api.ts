import type { Either } from '@application/common/either';
import {
  LoadProgressSummaryUseCase,
  type ProgressSummary,
} from '@application/use-cases/load-progress-summary';
import type { GameId } from '@domain/progress/player-progress';

import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import {
  PlayerProgressMother,
  type SavedLevel,
} from '../player-progress/player-progress-mother';

const STORAGE_ERROR = new Error('storage offline');

interface SavedVariant {
  highScore: number;
  completed: number;
  unfinished: number;
}

/**
 * Testing API: the progress summary of each variant on the home screen
 * (CU-08 summary, HU01). `given` records each variant's high score and how
 * many levels were completed or left unfinished, and whether the progress
 * can be loaded; `when` saves that progress, built with
 * `PlayerProgressMother`, in the repository fake and loads the summary with
 * `LoadProgressSummaryUseCase`; `then` checks the summaries returned.
 */
export class LoadProgressSummaryTestAPI {
  private readonly saved = new Map<GameId, SavedVariant>();
  private progressFails = false;
  private localLimit = Infinity;
  private outcome: Either<Error, readonly ProgressSummary[]> | undefined;
  private failure: unknown;

  /** Names the starting condition: nothing saved for any variant. */
  givenNoProgressIsSaved(): this {
    return this;
  }

  givenTheHighScoreOf(gameId: GameId, highScore: number): this {
    this.saved.set(gameId, { ...this.variant(gameId), highScore });
    return this;
  }

  givenTheLevelsPlayedIn(
    gameId: GameId,
    completed: number,
    unfinished = 0,
  ): this {
    this.saved.set(gameId, { ...this.variant(gameId), completed, unfinished });
    return this;
  }

  givenTheProgressCannotBeLoaded(): this {
    this.progressFails = true;
    return this;
  }

  givenOnlyThisManyLocalLevels(limit: number): this {
    this.localLimit = limit;
    return this;
  }

  async whenTheSummaryIsLoadedFor(...gameIds: GameId[]): Promise<this> {
    const progress = new InMemoryProgressRepository();
    this.saved.forEach((variant, gameId) =>
      progress.holding(progressOf(gameId, variant)),
    );
    if (this.progressFails) progress.failLoadingWith(STORAGE_ERROR);
    try {
      this.outcome = await new LoadProgressSummaryUseCase({
        progress,
        levels: {
          findByGame: (gameId) =>
            Promise.resolve(
              Object.keys(progressOf(gameId, this.variant(gameId)).levels)
                .slice(0, this.localLimit)
                .map((id, index) => ({ id, gameId, order: index + 1 })),
            ),
        },
      }).execute({ gameIds });
    } catch (error) {
      this.failure = error;
    }
    return this;
  }

  thenTheSummariesAre(...summaries: ProgressSummary[]): this {
    const loaded = this.theOutcome().fold(
      (error) => {
        throw error;
      },
      (values) => values,
    );
    expect(loaded).toEqual(summaries);
    return this;
  }

  /** The use case lets the exception go; the exception decorator turns it into a Left. */
  thenTheStorageErrorPropagates(): this {
    expect(this.failure).toBe(STORAGE_ERROR);
    return this;
  }

  private variant(gameId: GameId): SavedVariant {
    return (
      this.saved.get(gameId) ?? { highScore: 0, completed: 0, unfinished: 0 }
    );
  }

  private theOutcome(): Either<Error, readonly ProgressSummary[]> {
    if (this.outcome === undefined) {
      throw new Error(
        'LoadProgressSummaryTestAPI: call whenTheSummaryIsLoadedFor()',
      );
    }
    return this.outcome;
  }
}

function progressOf(gameId: GameId, variant: SavedVariant) {
  const levels: SavedLevel[] = [
    ...Array.from({ length: variant.completed }, (_, i) => ({
      id: `${gameId}-done-${i + 1}`,
      completed: true,
      bestScore: 400,
      stars: 0,
    })),
    ...Array.from({ length: variant.unfinished }, (_, i) => ({
      id: `${gameId}-open-${i + 1}`,
      completed: false,
      bestScore: 150,
      stars: 0,
    })),
  ];
  return PlayerProgressMother.withTheLevels(levels, {
    gameId,
    highScore: variant.highScore,
  });
}
