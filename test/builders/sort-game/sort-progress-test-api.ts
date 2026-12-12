import type { PlayerProgress } from '@domain/progress/player-progress';
import type {
  FinishedGameSummary,
  ProgressEvaluation,
} from '@domain/progress/progress-model';
import { SortProgressModel } from '@domain/variants/hexa-sort/sort-progress-model';

import { FinishedGameMother } from '../finish-game/finished-game-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';

/** The level every scenario plays, and the one the model unlocks after it. */
const LEVEL = 'sort-01';
const NEXT_LEVEL = 'sort-02';
/** The score of a win when the test does not say otherwise. */
const A_WINNING_SCORE = 120;

/**
 * Testing API: Hexa Sort's progress Strategy (RN-25, CU-07). `given`
 * records the saved best score of `sort-01`, or none; `when` evaluates a
 * win, a defeat or a quit of that level; `then` checks the saved level, the
 * missing stars (Sort has none), the unlocked level, the record and whether
 * the score is sent, or that nothing changed.
 */
export class SortProgressTestAPI {
  private saved: { bestScore: number; completed: boolean } | null = null;

  private before: PlayerProgress | null = null;
  private evaluation: ProgressEvaluation | null = null;

  // GIVEN
  givenTheLevelWasCompletedWithABestScoreOf(bestScore: number): this {
    this.saved = { bestScore, completed: true };
    return this;
  }

  /** The level was saved with a score but never completed. */
  givenTheLevelWasLeftUnfinishedWithABestScoreOf(bestScore: number): this {
    this.saved = { bestScore, completed: false };
    return this;
  }

  // WHEN
  whenTheLevelIsWonWithAScoreOf(score = A_WINNING_SCORE): this {
    return this.evaluate(
      FinishedGameMother.aSortVictory({ levelId: LEVEL, score }),
    );
  }

  whenTheLevelIsLost(): this {
    return this.evaluate(FinishedGameMother.aSortDefeat({ levelId: LEVEL }));
  }

  whenThePlayerQuits(): this {
    return this.evaluate(
      FinishedGameMother.aQuit({ gameId: 'hexa-sort', levelId: LEVEL }),
    );
  }

  // THEN
  /** The saved progress gains the level, completed, with no stars (RN-25). */
  thenTheLevelIsSavedWithABestScoreOf(bestScore: number): this {
    expect(this.evaluated().progress).toEqual({
      ...this.previous(),
      levels: { [LEVEL]: { completed: true, bestScore, stars: 0 } },
    });
    return this;
  }

  thenNoStarsAreAwarded(): this {
    expect(this.evaluated().stars).toBeNull();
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

  /** Not a new record, so its score is not sent to the server. */
  thenItIsNotARecordToSubmit(): this {
    expect(this.evaluated().isNewRecord).toBe(false);
    expect(this.evaluated().shouldSubmitScore).toBe(false);
    return this;
  }

  /** A new record, and its score is sent to the server. */
  thenItIsANewRecordToSubmit(): this {
    expect(this.evaluated().isNewRecord).toBe(true);
    expect(this.evaluated().shouldSubmitScore).toBe(true);
    return this;
  }

  /** No progress to save, no record, no stars, no unlock, no score to send. */
  thenNothingChanges(): this {
    expect(this.evaluated()).toEqual({
      progress: null,
      isNewRecord: false,
      stars: null,
      unlockedLevelId: null,
      shouldSubmitScore: false,
    });
    return this;
  }

  /** The progress handed to the model is not modified. */
  thenThePreviousProgressIsUntouched(): this {
    expect(this.previous()).toEqual(this.progress());
    return this;
  }

  private evaluate(summary: FinishedGameSummary): this {
    this.before = this.progress();
    this.evaluation = new SortProgressModel((levelId) =>
      levelId === LEVEL ? NEXT_LEVEL : null,
    ).evaluate(this.before, summary);
    return this;
  }

  /** A new copy on every call, so the evaluated one can be compared. */
  private progress(): PlayerProgress {
    return this.saved === null
      ? PlayerProgressMother.aPlayerProgress({
          gameId: 'hexa-sort',
          highScore: 0,
        })
      : PlayerProgressMother.withTheLevels(
          [{ id: LEVEL, ...this.saved, stars: 0 }],
          { gameId: 'hexa-sort' },
        );
  }

  private previous(): PlayerProgress {
    if (this.before === null)
      throw new Error('SortProgressTestAPI: nothing was evaluated');
    return this.before;
  }

  private evaluated(): ProgressEvaluation {
    if (this.evaluation === null)
      throw new Error('SortProgressTestAPI: nothing was evaluated');
    return this.evaluation;
  }
}
