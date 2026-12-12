import type { Either } from '@application/common/either';
import { UnexpectedError } from '@application/common/unexpected-error';
import type { ILevelSummary } from '@application/ports/level-repository';
import {
  LoadLevelsUseCase,
  type LevelSelection,
  type LevelSelectionEntry,
} from '@application/use-cases/load-levels';
import type { GameId } from '@domain/progress/player-progress';

import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import {
  PlayerProgressMother,
  type SavedLevel,
} from '../player-progress/player-progress-mother';

const GAME: GameId = 'hexa-fit';

/** A level that was published once and is no longer in the variant's list. */
const UNLISTED_LEVEL = 'old-level';

/** What a level's saved progress shows on the level selection screen. */
export type LevelShown = Pick<
  LevelSelectionEntry,
  'completed' | 'stars' | 'bestScore'
>;

/**
 * Testing API: the level selection screen of a level-based variant (CU-08).
 * `given` records the order of each listed level, the levels completed with
 * their stars and score or left unfinished, and whether the progress can be loaded; `when`
 * stores them in the repository fakes, the progress built with
 * `PlayerProgressMother`, and loads the selection with `LoadLevelsUseCase`;
 * `then` checks the levels listed, which are unlocked and the totals. A
 * level of order `n` has the id `fit-n`.
 */
export class LoadLevelsTestAPI {
  private readonly orders: number[] = [];
  private readonly saved: SavedLevel[] = [];
  private progressFails = false;
  private outcome: Either<Error, LevelSelection> | undefined;

  /** The levels in the variant's list, stored in the order given. */
  givenTheLevels(...orders: number[]): this {
    this.orders.push(...orders);
    return this;
  }

  /** Names the starting condition: nothing saved yet for the variant. */
  givenNoProgress(): this {
    return this;
  }

  givenTheLevelWasCompleted(order: number, stars = 3, bestScore = 500): this {
    this.saved.push({ id: idOf(order), completed: true, stars, bestScore });
    return this;
  }

  givenTheLevelWasLeftUnfinished(order: number): this {
    this.saved.push({
      id: idOf(order),
      completed: false,
      stars: 0,
      bestScore: 150,
    });
    return this;
  }

  givenALevelNoLongerListedWasCompleted(): this {
    this.saved.push({
      id: UNLISTED_LEVEL,
      completed: true,
      stars: 3,
      bestScore: 900,
    });
    return this;
  }

  givenTheProgressCannotBeLoaded(): this {
    this.progressFails = true;
    return this;
  }

  async whenTheLevelSelectionIsLoaded(): Promise<this> {
    const levels = new InMemoryLevelRepository<ILevelSummary>();
    this.orders.forEach((order) =>
      levels.add({ id: idOf(order), gameId: GAME, order }),
    );
    const progress = new InMemoryProgressRepository();
    if (this.saved.length > 0) {
      progress.holding(PlayerProgressMother.withTheLevels(this.saved));
    }
    if (this.progressFails) progress.failLoadingWith(STORAGE_ERROR);
    this.outcome = await new LoadLevelsUseCase({ levels, progress }).execute({
      gameId: GAME,
    });
    return this;
  }

  thenTheLevelsAreListedAs(...levelIds: string[]): this {
    expect(this.selection().levels.map(({ id }) => id)).toEqual(levelIds);
    return this;
  }

  thenOnlyTheseLevelsAreUnlocked(...levelIds: string[]): this {
    const unlocked = this.selection()
      .levels.filter(({ locked }) => !locked)
      .map(({ id }) => id);
    expect(unlocked).toEqual(levelIds);
    return this;
  }

  thenTheLevelShows(levelId: string, shown: LevelShown): this {
    const entry = this.selection().levels.find(({ id }) => id === levelId);
    expect(entry).toMatchObject(shown);
    return this;
  }

  thenTheTotalsAre(completedLevels: number, totalStars: number): this {
    expect(this.selection()).toMatchObject({ completedLevels, totalStars });
    return this;
  }

  thenItFailsWithTheStorageError(): this {
    const error = this.theOutcome().fold(
      (failure) => failure,
      () => null,
    );
    expect(error).toBeInstanceOf(UnexpectedError);
    expect(error?.cause).toBe(STORAGE_ERROR);
    return this;
  }

  private selection(): LevelSelection {
    return this.theOutcome().fold(
      (error) => {
        throw error;
      },
      (selection) => selection,
    );
  }

  private theOutcome(): Either<Error, LevelSelection> {
    if (this.outcome === undefined) {
      throw new Error(
        'LoadLevelsTestAPI: call whenTheLevelSelectionIsLoaded()',
      );
    }
    return this.outcome;
  }
}

const STORAGE_ERROR = new Error('Progress unavailable');

function idOf(order: number): string {
  return `fit-${order}`;
}
