import { nextLevelAfter } from '@application/common/level-sequence';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { emptyProgress } from '@domain/progress/player-progress';
import { SortVariantFactory } from '@domain/variants/hexa-sort/sort-variant-factory';

import { FinishedGameMother } from '../finish-game/finished-game-mother';
import { type BundledOrder, SortLevelMother } from './sort-level-mother';

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

type SortGame = ReturnType<SortVariantFactory['createEngine']>;

/** The seed every level starts with: any seed plays the level's board. */
const SEED = 7;

/**
 * What `A_SORT_SPEC` puts on the board, written out on purpose instead of
 * read from the spec, so a broken reading cannot pass by reading nothing.
 */
const THE_LEVEL_STACKS = [
  { cell: new HexCoord(0, -2), chips: [0, 0, 1] },
  { cell: new HexCoord(0, 2), chips: [1, 1] },
];
const THE_LEVEL_BLOCKED_CELL = new HexCoord(0, 0);
/** The 19 cells of the hexagon of radius 2, but the blocked one. */
const THE_LEVEL_FREE_CELLS = 18;

/**
 * Testing API: Hexa Sort's Abstract Factory (CU-01, CU-07, RN-25). `given`
 * records the bundled levels or a broken level; `when` creates the factory
 * with them and starts a level (with or without a seed, or a level with no
 * id) or wins one; `then` checks the flags, the session, the refusal or the
 * level the win unlocks.
 */
export class SortVariantFactoryTestAPI {
  private bundled: readonly BundledOrder[] = [];
  private withoutGoals = false;
  private throwingListener = false;

  private created: SortVariantFactory | null = null;
  private started: SortGame | null = null;
  private error: unknown = null;
  private readonly listenerErrors: string[] = [];
  private unlocked: { readonly id: string | null } | null = null;

  // GIVEN
  givenTheBundledLevels(...orders: BundledOrder[]): this {
    this.bundled = orders;
    return this;
  }

  givenALevelWithZeroGoals(): this {
    this.withoutGoals = true;
    return this;
  }

  givenAThrowingListenerWithAnErrorHandler(): this {
    this.throwingListener = true;
    return this;
  }

  // WHEN
  whenTheFactoryIsCreated(): this {
    this.created = this.factory();
    return this;
  }

  whenTheLevelStarts(order: BundledOrder = 1): this {
    return this.start(this.bundledLevel(order), SEED);
  }

  whenTheLevelStartsWithoutASeed(): this {
    return this.start(this.bundledLevel(1), null);
  }

  /** Something with neither an id nor a spec is handed over as the level. */
  whenALevelWithoutAnIdStarts(): this {
    try {
      this.factory().createEngine({ seed: SEED, level: {} });
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  whenTheLevelIsWonTheFirstTime(order: BundledOrder): this {
    return this.win(idOf(order));
  }

  /** A level downloaded from the server, not among the bundled ones, is won. */
  whenTheDownloadedLevelIsWon(): this {
    const { id } = SortLevelMother.aDownloadedLevel();
    if (typeof id !== 'string')
      throw new Error('SortVariantFactoryTestAPI: the level has no id');
    return this.win(id);
  }

  // THEN
  thenItIsASeededLevelVariant(): this {
    const factory = this.created;
    if (factory === null)
      throw new Error('SortVariantFactoryTestAPI: no factory was created');
    expect(factory.gameId).toBe('hexa-sort');
    expect(factory.usesSeed).toBe(true);
    expect(factory.usesLevels).toBe(true);
    return this;
  }

  /** The board of `A_SORT_SPEC`, written out: its stacks and blocked cell. */
  thenTheGameIsTheLevel(): this {
    if (this.started === null)
      throw new Error(
        `SortVariantFactoryTestAPI: no level started (${String(this.error)})`,
      );
    const { board } = this.started;
    for (const { cell, chips } of THE_LEVEL_STACKS) {
      expect(board.cellAt(cell)?.chips).toEqual(chips);
    }
    expect(board.contains(THE_LEVEL_BLOCKED_CELL)).toBe(false);
    expect(board.shape.size).toBe(THE_LEVEL_FREE_CELLS);
    return this;
  }

  thenTheStartIsRefusedWith(errorType: ErrorType): this {
    expect(this.started).toBeNull();
    expect(this.error).toBeInstanceOf(errorType);
    return this;
  }

  thenTheListenerErrorIsReportedWithoutThrowing(eventType: string): this {
    expect(this.error).toBeNull();
    expect(this.listenerErrors).toContain(eventType);
    return this;
  }

  /** The whole message: the level's id, then each invalid field and why. */
  thenTheRefusalReads(message: string): this {
    expect(this.error).toEqual(new RangeError(message));
    return this;
  }

  /** The refusal names the level by its id, or says it has none. */
  thenTheRefusalNamesTheLevelAs(name: string): this {
    const message = this.error instanceof Error ? this.error.message : '';
    expect(message).toContain(`Hexa Sort level ${name} is invalid: `);
    return this;
  }

  thenTheUnlockedLevelIs(order: BundledOrder): this {
    expect(this.unlockedId()).toBe(idOf(order));
    return this;
  }

  thenNoLevelIsUnlocked(): this {
    expect(this.unlockedId()).toBeNull();
    return this;
  }

  private bundledLevel(order: BundledOrder): LevelDefinition {
    return LevelBuilder.fromData(
      SortLevelMother.theBundledLevel(
        order,
        this.withoutGoals ? { spec: { goals: 0 } } : {},
      ),
    );
  }

  private start(level: LevelDefinition, seed: number | null): this {
    try {
      this.started = this.factory().createEngine({
        seed,
        level,
        listeners: this.throwingListener
          ? [
              () => {
                throw new Error('listener failed');
              },
            ]
          : undefined,
        onListenerError: this.throwingListener
          ? (_error, event) => {
              this.listenerErrors.push(event.type);
            }
          : undefined,
      });
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  private win(levelId: string): this {
    const evaluation = this.factory()
      .createProgressModel()
      .evaluate(
        emptyProgress('hexa-sort'),
        FinishedGameMother.aSortVictory({ levelId }),
      );
    this.unlocked = {
      id: evaluation.firstCompletion
        ? nextLevelAfter(
            this.bundled.map((n) => ({ id: idOf(n), order: n })),
            levelId,
          )
        : null,
    };
    return this;
  }

  private factory(): SortVariantFactory {
    return new SortVariantFactory();
  }

  private unlockedId(): string | null {
    if (this.unlocked === null)
      throw new Error('SortVariantFactoryTestAPI: no level was won');
    return this.unlocked.id;
  }
}

/** The id the Mother gives a bundled level. */
function idOf(order: BundledOrder): string {
  const { id } = SortLevelMother.theBundledLevel(order);
  if (typeof id !== 'string')
    throw new Error('SortVariantFactoryTestAPI: a bundled level has no id');
  return id;
}
