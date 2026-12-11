import {
  emptyProgress,
  type GameId,
  type LevelProgressEntry,
  mergeProgress,
  type PlayerProgress,
} from '@domain/progress/player-progress';

import {
  type PlayerProgressOverrides,
  PlayerProgressMother,
  type SavedLevel,
} from './player-progress-mother';

type Side = 'local' | 'remote';
type SideData = {
  levels: readonly SavedLevel[];
  overrides: PlayerProgressOverrides;
};

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: a player's progress for one variant (RN-33, RN-36). `given`
 * records the local and remote progress in primitives; `when` asks the
 * Mother for both and merges them, in either order, or starts a variant with
 * no progress; `then` checks the result or the refusal by error type.
 */
export class PlayerProgressTestAPI {
  private readonly sides: Record<Side, SideData> = {
    local: { levels: [], overrides: {} },
    remote: { levels: [], overrides: {} },
  };
  private progress: PlayerProgress | null = null;
  private error: unknown = null;

  // GIVEN
  givenTheLocalProgress(levels: readonly SavedLevel[], highScore = 0): this {
    return this.withSide('local', levels, highScore);
  }

  givenTheRemoteProgress(levels: readonly SavedLevel[], highScore = 0): this {
    return this.withSide('remote', levels, highScore);
  }

  /** The progress of one side, `'local'` or `'remote'`. */
  givenTheProgressOn(
    side: Side,
    levels: readonly SavedLevel[],
    highScore = 0,
  ): this {
    return this.withSide(side, levels, highScore);
  }

  givenTheRemoteProgressBelongsTo(gameId: GameId): this {
    const remote = this.sides.remote;
    this.sides.remote = {
      ...remote,
      overrides: { ...remote.overrides, gameId },
    };
    return this;
  }

  // WHEN
  whenAVariantStartsWithNoProgress(gameId: GameId): this {
    this.progress = emptyProgress(gameId);
    return this;
  }

  /** Merges both sides, `first` passed first. */
  whenBothAreMerged(first: Side = 'local'): this {
    const second: Side = first === 'local' ? 'remote' : 'local';
    try {
      this.progress = mergeProgress(this.side(first), this.side(second));
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheProgressIsEmptyFor(gameId: GameId): this {
    expect(this.result()).toEqual({ gameId, highScore: 0, levels: {} });
    return this;
  }

  /** The whole progress: its variant, high score and exactly these levels. */
  thenTheProgressIs(
    gameId: GameId,
    highScore: number,
    levels: readonly SavedLevel[],
  ): this {
    const expected: PlayerProgress = {
      gameId,
      highScore,
      levels: Object.fromEntries(
        levels.map(({ id, ...entry }): [string, LevelProgressEntry] => [
          id,
          entry,
        ]),
      ),
    };
    expect(this.result()).toEqual(expected);
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.progress).toBeNull();
    expect(this.error).toBeInstanceOf(errorType);
    return this;
  }

  private withSide(
    side: Side,
    levels: readonly SavedLevel[],
    highScore: number,
  ): this {
    this.sides[side] = {
      levels,
      overrides: { ...this.sides[side].overrides, highScore },
    };
    return this;
  }

  private side(side: Side): PlayerProgress {
    const { levels, overrides } = this.sides[side];
    return PlayerProgressMother.withTheLevels(levels, overrides);
  }

  private result(): PlayerProgress {
    if (this.progress === null)
      throw new Error('PlayerProgressTestAPI: no progress was produced');
    return this.progress;
  }
}
