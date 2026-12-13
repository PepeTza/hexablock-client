import type { DomainEvent } from '@domain/engine/events/domain-event';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import type { ProgressEvaluation } from '@domain/progress/progress-model';
import { MergeVariantFactory } from '@domain/variants/hexa-merge/merge-variant-factory';

import { FinishedGameMother } from '../finish-game/finished-game-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';

const MERGE = 'hexa-merge';

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: Hexa Merge's Abstract Factory (CU-01, CU-07). `given` records
 * the seed and the high score; `when` creates a session or evaluates a
 * finished game through the factory; `then` holds the assertions.
 */
export class MergeVariantFactoryTestAPI {
  private readonly factory = new MergeVariantFactory();
  private seed: number | null = 42;
  private highScore = 0;
  private throwingListener = false;

  private readonly events: DomainEvent[] = [];
  private readonly listenerErrors: string[] = [];
  private startError: unknown = null;
  private evaluation: ProgressEvaluation | null = null;

  // GIVEN
  givenNoSeed(): this {
    this.seed = null;
    return this;
  }

  givenAHighScoreOf(score: number): this {
    this.highScore = score;
    return this;
  }

  givenAThrowingListenerWithAnErrorHandler(): this {
    this.throwingListener = true;
    return this;
  }

  // WHEN
  whenTheFactoryStartsAGame(): this {
    try {
      this.startGame();
    } catch (error) {
      this.startError = error;
    }
    return this;
  }

  whenTheFirstSlideIsPlayed(): this {
    this.startGame().applyMove({ direction: HexDirection.EAST });
    return this;
  }

  whenAGameEndsWithAScoreOf(score: number): this {
    this.evaluation = this.factory.createProgressModel().evaluate(
      PlayerProgressMother.aPlayerProgress({
        gameId: MERGE,
        highScore: this.highScore,
      }),
      FinishedGameMother.aFinishedGame({ gameId: MERGE, score }),
    );
    return this;
  }

  // THEN
  thenItIsASeededEndlessVariant(): this {
    expect(this.factory.gameId).toBe(MERGE);
    expect(this.factory.usesSeed).toBe(true);
    expect(this.factory.usesLevels).toBe(false);
    return this;
  }

  thenATileSpawns(): this {
    expect(this.events.some((event) => event.type === 'TileSpawned')).toBe(
      true,
    );
    return this;
  }

  thenTheStartIsRefusedWith(errorType: ErrorType): this {
    expect(this.startError).toBeInstanceOf(errorType);
    return this;
  }

  thenTheListenerErrorIsReportedWithoutThrowing(eventType: string): this {
    expect(this.startError).toBeNull();
    expect(this.listenerErrors).toContain(eventType);
    return this;
  }

  thenItIsANewRecord(): this {
    expect(this.evaluated().isNewRecord).toBe(true);
    return this;
  }

  thenItIsNotANewRecord(): this {
    expect(this.evaluated().isNewRecord).toBe(false);
    return this;
  }

  thenTheHighScoreBecomes(score: number): this {
    expect(this.evaluated().progress?.highScore).toBe(score);
    return this;
  }

  thenTheProgressIsUnchanged(): this {
    expect(this.evaluated().progress).toBeNull();
    return this;
  }

  private startGame() {
    return this.factory.createEngine({
      seed: this.seed,
      listeners: [
        (event) => this.events.push(event),
        ...(this.throwingListener
          ? [
              () => {
                throw new Error('listener failed');
              },
            ]
          : []),
      ],
      onListenerError: this.throwingListener
        ? (_error, event) => {
            this.listenerErrors.push(event.type);
          }
        : undefined,
    });
  }

  private evaluated(): ProgressEvaluation {
    if (this.evaluation === null)
      throw new Error('MergeVariantFactoryTestAPI: no game was evaluated');
    return this.evaluation;
  }
}
