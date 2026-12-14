import { nextLevelAfter } from '@application/common/level-sequence';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { ProgressEvaluation } from '@domain/progress/progress-model';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { FIT_DEMO_ID, FIT_DEMO_LEVEL } from '@frameworks/fit-demo';

import { FinishedGameMother } from '../finish-game/finished-game-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import { type BundledOrder, FitLevelMother } from './fit-level-mother';

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

type FitGame = ReturnType<FitVariantFactory['createEngine']>;

/** A level the factory never read, so it knows no rewards for it. */
const UNREAD_LEVEL = 'fit-99';

/**
 * Testing API: Hexa Fit's Abstract Factory (CU-01, CU-07, RN-18, RN-19).
 * `given` records the bundled levels, a downloaded level, a saved record or
 * a broken level; `when` creates the factory with them and starts a level,
 * evaluates wins or checks the demo level; `then` checks the session, the
 * stars, the unlocked levels or the refusal.
 */
export class FitVariantFactoryTestAPI {
  private bundled: readonly BundledOrder[] = [];
  private downloaded: { twoStars: number; threeStars: number } | null = null;
  private record: {
    order: BundledOrder;
    bestScore: number;
    stars: number;
  } | null = null;
  private withoutPieces = false;
  private throwingListener = false;

  private created: FitVariantFactory | null = null;
  private startedOrder: BundledOrder | null = null;

  private started: { level: LevelDefinition; game: FitGame } | null = null;
  private error: unknown = null;
  private readonly listenerErrors: string[] = [];
  private evaluation: ProgressEvaluation | null = null;
  private unlockedOrders: (number | null)[] = [];
  private demoChecked: { valid: boolean; figureSize: number } | null = null;

  // GIVEN
  givenTheBundledLevels(...orders: BundledOrder[]): this {
    this.bundled = orders;
    return this;
  }

  /** A downloaded level, second in order, with its own star thresholds. */
  givenADownloadedLevelWithThresholds(
    twoStars: number,
    threeStars: number,
  ): this {
    this.downloaded = { twoStars, threeStars };
    return this;
  }

  givenARecordOn(order: BundledOrder, bestScore: number, stars: number): this {
    this.record = { order, bestScore, stars };
    return this;
  }

  givenTheLevelHasNoPieces(): this {
    this.withoutPieces = true;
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

  whenTheLevelStarts(order: BundledOrder): this {
    this.startedOrder = order;
    const level = LevelBuilder.fromData(
      FitLevelMother.theBundledLevel(
        order,
        this.withoutPieces ? { pieces: [] } : {},
      ),
    );
    try {
      this.started = {
        level,
        game: this.factory().createEngine({
          seed: null,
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
        }),
      };
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  whenTheLevelIsWonWithAScoreOf(score: number, order: BundledOrder = 1): this {
    this.evaluation = this.evaluate(this.factory(), idOf(order), score);
    return this;
  }

  /** Each bundled level, from the first order on, is won for the first time. */
  whenEachLevelIsWonInOrder(score: number): this {
    const factory = this.factory();
    this.unlockedOrders = [...this.bundled]
      .sort((a, b) => a - b)
      .map((order) => {
        const unlocked = this.evaluate(factory, idOf(order), score)
          .firstCompletion
          ? nextLevelAfter(
              this.bundled.map((n) => ({ id: idOf(n), order: n })),
              idOf(order),
            )
          : null;
        return this.bundled.find((next) => idOf(next) === unlocked) ?? null;
      });
    return this;
  }

  /** The downloaded level is started during play, then won. */
  whenTheDownloadedLevelIsWonWithAScoreOf(score: number): this {
    const factory = this.factory();
    const level = LevelBuilder.fromData(
      FitLevelMother.aDownloadedLevel(
        this.downloaded === null ? {} : { starThresholds: this.downloaded },
      ),
    );
    factory.createEngine({ seed: null, level });
    this.evaluation = this.evaluate(factory, level.id, score);
    return this;
  }

  whenALevelThatWasNeverReadIsWon(): this {
    try {
      this.evaluation = this.evaluate(this.factory(), UNREAD_LEVEL, 900);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  /** The demo level is validated and read by a factory that bundles it. */
  whenTheDemoLevelIsChecked(): this {
    const factory = new FitVariantFactory([FIT_DEMO_LEVEL]);
    this.demoChecked = {
      valid: createHexFitLevelValidator().validate(FIT_DEMO_LEVEL).valid,
      figureSize: factory.readLevel(FIT_DEMO_LEVEL).figure.size,
    };
    return this;
  }

  // THEN
  thenItIsALevelVariantWithoutSeed(): this {
    const factory = this.created;
    if (factory === null)
      throw new Error('FitVariantFactoryTestAPI: no factory was created');
    expect(factory.gameId).toBe('hexa-fit');
    expect(factory.usesSeed).toBe(false);
    expect(factory.usesLevels).toBe(true);
    return this;
  }

  /** The board is the level's figure and the tray holds its pieces, in order. */
  thenTheGameIsTheLevel(): this {
    if (this.started === null)
      throw new Error(
        `FitVariantFactoryTestAPI: no level started (${String(this.error)})`,
      );
    const { level, game } = this.started;
    const figure = Array.isArray(level.spec.figure) ? level.spec.figure : [];
    const keys = figure.map((cell: unknown) =>
      isRecord(cell) && typeof cell.q === 'number' && typeof cell.r === 'number'
        ? new HexCoord(cell.q, cell.r).key()
        : '',
    );
    expect(game.board.shape.coords.map((cell) => cell.key()).sort()).toEqual(
      keys.sort(),
    );
    expect(game.state.pendingPieces.map(({ piece }) => piece.shape.id)).toEqual(
      level.spec.pieces,
    );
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

  /** The refusal names the level and the path of its invalid field. */
  thenTheRefusalNamesTheLevelAndTheField(fieldPath: string): this {
    const message = this.error instanceof Error ? this.error.message : '';
    if (this.startedOrder === null)
      throw new Error('FitVariantFactoryTestAPI: no level was started');
    expect(message).toContain(`level ${idOf(this.startedOrder)} is invalid`);
    expect(message).toContain(`${fieldPath}: `);
    return this;
  }

  thenTheEvaluationIsRefusedWith(errorType: ErrorType): this {
    expect(this.evaluation).toBeNull();
    expect(this.error).toBeInstanceOf(errorType);
    return this;
  }

  thenTheStarsAre(stars: number): this {
    expect(this.evaluated().stars).toBe(stars);
    return this;
  }

  /** The level each win unlocked, by order; `null` when none. */
  thenTheUnlockedOrdersAre(orders: readonly (number | null)[]): this {
    expect(this.unlockedOrders).toEqual(orders);
    return this;
  }

  thenItIsTheFirstCompletion(): this {
    expect(this.evaluated().firstCompletion).toBe(true);
    return this;
  }

  thenNoLevelIsUnlocked(): this {
    expect(this.evaluated().firstCompletion).toBe(false);
    return this;
  }

  thenItIsANewRecord(): this {
    expect(this.evaluated().isNewRecord).toBe(true);
    return this;
  }

  thenTheDemoLevelIsValidWithThreeCells(): this {
    expect(this.demoChecked).toEqual({ valid: true, figureSize: 3 });
    expect(FIT_DEMO_LEVEL.id).toBe(FIT_DEMO_ID);
    return this;
  }

  private factory(): FitVariantFactory {
    return new FitVariantFactory(
      this.bundled.map((order) =>
        LevelBuilder.fromData(FitLevelMother.theBundledLevel(order)),
      ),
    );
  }

  private evaluate(
    factory: FitVariantFactory,
    levelId: string,
    score: number,
  ): ProgressEvaluation {
    const progress =
      this.record === null
        ? PlayerProgressMother.aPlayerProgress({
            gameId: 'hexa-fit',
            highScore: 0,
          })
        : PlayerProgressMother.withACompletedLevel({
            levelId: idOf(this.record.order),
            bestScore: this.record.bestScore,
            stars: this.record.stars,
          });
    return factory
      .createProgressModel()
      .evaluate(progress, FinishedGameMother.aLevelVictory({ levelId, score }));
  }

  private evaluated(): ProgressEvaluation {
    if (this.evaluation === null)
      throw new Error(
        `FitVariantFactoryTestAPI: nothing was evaluated (${String(this.error)})`,
      );
    return this.evaluation;
  }
}

/** The id the Mother gives a bundled level. */
function idOf(order: BundledOrder): string {
  const { id } = FitLevelMother.theBundledLevel(order);
  if (typeof id !== 'string')
    throw new Error('FitVariantFactoryTestAPI: a bundled level has no id');
  return id;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
