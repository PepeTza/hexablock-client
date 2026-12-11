import type { PlayerProgress } from '@domain/progress/player-progress';
import type { ProgressEvaluation } from '@domain/progress/progress-model';
import {
  completedFitScore,
  type FitScoreConfig,
  FitProgressModel,
} from '@domain/variants/hexa-fit/fit-progress-model';

import { FinishedGameMother } from '../finish-game/finished-game-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';

/** The level played and the one after it, with its star thresholds. */
const LEVEL = 'fit-01';
const NEXT_LEVEL = 'fit-02';
const TWO_STARS = 600;
const THREE_STARS = 800;

/**
 * Testing API: the Hexa Fit score of a completed level and its progress
 * Strategy (RN-18, RN-19). The level gives two stars from 600 points and
 * three from 800, and unlocks the next level. `given` records the score
 * economy and the record already saved; `when` scores a completed level or
 * evaluates a win or a quit; `then` checks the points, the stars, the record
 * and the unlocked level.
 */
export class FitScoringTestAPI {
  private economy: FitScoreConfig | undefined;
  private record: { bestScore: number; stars: number } | null = null;

  private score: number | null = null;
  private before: PlayerProgress | null = null;
  private evaluation: ProgressEvaluation | null = null;

  // GIVEN
  givenTheScoreEconomy(economy: FitScoreConfig): this {
    this.economy = economy;
    return this;
  }

  givenARecordOf(bestScore: number, stars: number): this {
    this.record = { bestScore, stars };
    return this;
  }

  // WHEN
  whenALevelIsCompleted(
    moves: number,
    pieces: number,
    durationMs: number,
  ): this {
    this.score = completedFitScore(moves, pieces, durationMs, this.economy);
    return this;
  }

  whenTheLevelIsWonWithAScoreOf(score: number): this {
    return this.evaluate(
      FinishedGameMother.aLevelVictory({ levelId: LEVEL, score }),
    );
  }

  whenTheLevelIsQuit(): this {
    return this.evaluate(FinishedGameMother.aQuit({ levelId: LEVEL }));
  }

  // THEN
  thenTheScoreIs(points: number): this {
    expect(this.score).toBe(points);
    return this;
  }

  thenTheStarsAre(stars: number): this {
    expect(this.evaluated().stars).toBe(stars);
    return this;
  }

  /** The level is saved as completed with this best score and stars. */
  thenTheLevelIsSavedWith(bestScore: number, stars: number): this {
    expect(this.evaluated().progress?.levels[LEVEL]).toEqual({
      completed: true,
      bestScore,
      stars,
    });
    return this;
  }

  thenTheNextLevelIsUnlocked(): this {
    expect(this.evaluated().unlockedLevelId).toBe(NEXT_LEVEL);
    return this;
  }

  thenNoLevelIsUnlocked(): this {
    expect(this.evaluated().unlockedLevelId).toBeNull();
    return this;
  }

  /** The next level is offered to play, whether or not it was locked. */
  thenTheNextLevelIsOffered(): this {
    expect(this.evaluated().nextLevelId).toBe(NEXT_LEVEL);
    return this;
  }

  thenTheProgressIsUnchanged(): this {
    expect(this.evaluated().progress).toBeNull();
    return this;
  }

  thenItIsNotANewRecord(): this {
    expect(this.evaluated().isNewRecord).toBe(false);
    return this;
  }

  thenItEarnsNoStars(): this {
    expect(this.evaluated().stars).toBeNull();
    return this;
  }

  thenNoScoreIsSubmitted(): this {
    expect(this.evaluated().shouldSubmitScore).toBe(false);
    return this;
  }

  /** The progress handed in was not changed in place. */
  thenTheSavedProgressIsNotMutated(): this {
    expect(this.before?.levels).toEqual(
      this.record === null
        ? {}
        : { [LEVEL]: { completed: true, ...this.record } },
    );
    return this;
  }

  private evaluate(game: Parameters<FitProgressModel['evaluate']>[1]): this {
    this.before =
      this.record === null
        ? PlayerProgressMother.aPlayerProgress({
            gameId: 'hexa-fit',
            highScore: 0,
          })
        : PlayerProgressMother.withACompletedLevel({
            levelId: LEVEL,
            ...this.record,
          });
    const model = new FitProgressModel((id) =>
      id === LEVEL
        ? {
            twoStars: TWO_STARS,
            threeStars: THREE_STARS,
            nextLevelId: NEXT_LEVEL,
          }
        : undefined,
    );
    this.evaluation = model.evaluate(this.before, game);
    return this;
  }

  private evaluated(): ProgressEvaluation {
    if (this.evaluation === null)
      throw new Error('FitScoringTestAPI: no game was evaluated');
    return this.evaluation;
  }
}
