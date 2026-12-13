import type { GameOutcome } from '@domain/engine/events/domain-event';
import type { GameState } from '@domain/engine/game/game-state';

import type { Either } from '@application/common/either';
import {
  type ApplyMoveOutput,
  ApplyMoveUseCase,
} from '@application/use-cases/apply-move';

import { cell, GameSessionMother } from '../game-session/game-session-mother';
import { withoutEvents } from '../game-session/game-session-test-api';
import type { PlaceColour, PlaceNumber } from '../game-session/test-variants';

const THE_CELL = cell(0, 0);
const A_TAKEN_CELL_VALUE = 7;

/**
 * Testing API: applying a move (CU-02). `given` records the board the number
 * game is played on and whether the cell is already taken; `when` starts the
 * game with `GameSessionMother`, replays that and runs `ApplyMoveUseCase`;
 * `then` checks the result, the state and the status it returns.
 */
export class ApplyMoveTestAPI {
  private radius = 1;
  private cellTaken = false;
  private placedValue = 0;
  private output: ApplyMoveOutput | undefined;
  private colourOutput: ApplyMoveOutput | undefined;

  /** Names the starting condition; the board is empty unless a given says so. */
  givenAnEmptyBoard(): this {
    return this;
  }

  givenTheCellIsAlreadyTaken(): this {
    this.cellTaken = true;
    return this;
  }

  givenABoardOfOneCell(): this {
    this.radius = 0;
    return this;
  }

  whenANumberIsPlaced(value: number): this {
    this.playANumber(value);
    return this;
  }

  whenANumberGameAndAColourGameEachPlayAMove(value: number): this {
    this.playANumber(value);
    this.colourOutput = this.unwrap(
      new ApplyMoveUseCase<PlaceColour>().execute({
        gameId: 'a-colour-game',
        engine: GameSessionMother.aColourGame(),
        move: { cell: THE_CELL, colour: 'red' },
      }),
    );
    return this;
  }

  thenTheMoveIsRejectedBecause(reason: string): this {
    expect(this.result().result).toEqual({ kind: 'rejected', reason });
    return this;
  }

  thenTheMoveIsAppliedFor(points: number): this {
    expect(withoutEvents(this.result().result)).toEqual({
      kind: 'applied',
      points,
      pendingOutcome: null,
    });
    return this;
  }

  /** The output carries the event the variant emitted for this move. */
  thenTheOutputCarriesTheMoveEvents(): this {
    const result = this.result().result;
    expect(
      result.kind === 'applied' ? result.events.map((e) => e.type) : [],
    ).toEqual(['NumberPlaced']);
    return this;
  }

  thenTheMoveEndsTheGameWith(outcome: GameOutcome): this {
    expect(withoutEvents(this.result().result)).toEqual({
      kind: 'applied',
      points: this.placedValue,
      pendingOutcome: outcome,
    });
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.state().score).toBe(score);
    return this;
  }

  thenTheMoveCountIs(moves: number): this {
    expect(this.state().moveCount).toBe(moves);
    return this;
  }

  thenTheGameKeepsPlaying(): this {
    expect(this.result().status).toBe('playing');
    return this;
  }

  thenTheGameIsResolvingTheMove(): this {
    expect(this.result().status).toBe('resolving');
    return this;
  }

  thenTheColourGameScores(score: number): this {
    expect(this.colourOutput?.state.score).toBe(score);
    return this;
  }

  private playANumber(value: number): void {
    this.placedValue = value;
    const game = GameSessionMother.aNumberGame({ radius: this.radius });
    if (this.cellTaken) {
      game.applyMove({ cell: THE_CELL, value: A_TAKEN_CELL_VALUE });
      game.resolutionDone();
    }
    this.output = this.unwrap(
      new ApplyMoveUseCase<PlaceNumber>().execute({
        gameId: 'a-number-game',
        engine: game,
        move: { cell: THE_CELL, value },
      }),
    );
  }

  private state(): GameState {
    return this.result().state;
  }

  private result(): ApplyMoveOutput {
    if (this.output === undefined) {
      throw new Error('ApplyMoveTestAPI: call a when method first');
    }
    return this.output;
  }

  private unwrap(outcome: Either<Error, ApplyMoveOutput>): ApplyMoveOutput {
    if (outcome.isLeft()) throw outcome.value;
    return outcome.value;
  }
}
