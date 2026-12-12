import type { Either } from '@application/common/either';
import {
  type RedoMoveOutput,
  RedoMoveUseCase,
} from '@application/use-cases/redo-move';
import {
  type UndoMoveOutput,
  UndoMoveUseCase,
} from '@application/use-cases/undo-move';

import {
  cell,
  GameSessionMother,
  type UndoPolicy,
} from '../game-session/game-session-mother';

/** Free cells of the radius-1 board, in the order the moves fill them. */
const CELLS = [cell(0, 0), cell(1, 0), cell(0, 1), cell(-1, 1)];

function cellFor(move: number) {
  const free = CELLS[move];
  if (free === undefined) {
    throw new Error('MoveHistoryTestAPI: refused more moves than free cells');
  }
  return free;
}

interface HistoryOutput {
  readonly changed: boolean;
  readonly state: { readonly score: number; readonly moveCount: number };
  readonly status: string;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

/**
 * Testing API: undoing and redoing a move (CU-04, CU-05). `given` records the
 * undo policy, the numbers played, an undo already made, a move played after
 * it, undos granted by a booster and a pause; `when` starts the number game
 * with `GameSessionMother`, replays all of that in that order and runs
 * `UndoMoveUseCase` or `RedoMoveUseCase`; `then` checks what it returns.
 */
export class MoveHistoryTestAPI {
  private undoPolicy: UndoPolicy = 'unlimited';
  private moves: readonly number[] = [];
  private undoneBefore = false;
  private moveAfterTheUndo: number | null = null;
  private grantedUndos = 0;
  private paused = false;
  private output: HistoryOutput | undefined;

  givenTheUndoPolicy(policy: UndoPolicy): this {
    this.undoPolicy = policy;
    return this;
  }

  /** Names the starting condition; no move is played unless a given says so. */
  givenNoMoveWasPlayed(): this {
    return this;
  }

  givenTheNumbersPlayed(...values: readonly number[]): this {
    this.moves = values;
    return this;
  }

  givenTheLastMoveWasUndone(): this {
    this.undoneBefore = true;
    return this;
  }

  givenANumberWasPlayedAfterTheUndo(value: number): this {
    this.moveAfterTheUndo = value;
    return this;
  }

  givenABoosterGrantsUndos(undos: number): this {
    this.grantedUndos = undos;
    return this;
  }

  givenTheGameIsPaused(): this {
    this.paused = true;
    return this;
  }

  whenTheLastMoveIsUndone(): this {
    const outcome = new UndoMoveUseCase().execute({
      gameId: 'a-number-game',
      engine: this.theGame(),
    });
    this.output = this.fromUndo(outcome);
    return this;
  }

  whenTheUndoneMoveIsRedone(): this {
    const outcome = new RedoMoveUseCase().execute({
      gameId: 'a-number-game',
      engine: this.theGame(),
    });
    this.output = this.fromRedo(outcome);
    return this;
  }

  thenTheMoveIsTakenBack(): this {
    expect(this.result().changed).toBe(true);
    return this;
  }

  thenNoMoveIsTakenBack(): this {
    expect(this.result().changed).toBe(false);
    return this;
  }

  thenTheMoveIsPlayedAgain(): this {
    return this.thenTheMoveIsTakenBack();
  }

  thenNoMoveIsPlayedAgain(): this {
    return this.thenNoMoveIsTakenBack();
  }

  thenTheScoreIs(score: number): this {
    expect(this.result().state.score).toBe(score);
    return this;
  }

  thenTheMoveCountIs(moves: number): this {
    expect(this.result().state.moveCount).toBe(moves);
    return this;
  }

  thenTheGameIsPlaying(): this {
    expect(this.result().status).toBe('playing');
    return this;
  }

  thenTheGameIsPaused(): this {
    expect(this.result().status).toBe('paused');
    return this;
  }

  thenUndoIsAvailable(): this {
    expect(this.result().canUndo).toBe(true);
    return this;
  }

  thenUndoIsUnavailable(): this {
    expect(this.result().canUndo).toBe(false);
    return this;
  }

  thenRedoIsAvailable(): this {
    expect(this.result().canRedo).toBe(true);
    return this;
  }

  thenRedoIsUnavailable(): this {
    expect(this.result().canRedo).toBe(false);
    return this;
  }

  private theGame() {
    const game = GameSessionMother.aNumberGame({ undo: this.undoPolicy });
    this.moves.forEach((value, index) => {
      game.applyMove({ cell: cellFor(index), value });
      game.resolutionDone();
    });
    if (this.undoneBefore) game.undo();
    if (this.moveAfterTheUndo !== null) {
      game.applyMove({
        cell: cellFor(this.moves.length),
        value: this.moveAfterTheUndo,
      });
      game.resolutionDone();
    }
    if (this.grantedUndos > 0) game.grantUndo(this.grantedUndos);
    if (this.paused) game.pause();
    return game;
  }

  private fromUndo(outcome: Either<Error, UndoMoveOutput>): HistoryOutput {
    if (outcome.isLeft()) throw outcome.value;
    const { undone, ...rest } = outcome.value;
    return { changed: undone, ...rest };
  }

  private fromRedo(outcome: Either<Error, RedoMoveOutput>): HistoryOutput {
    if (outcome.isLeft()) throw outcome.value;
    const { redone, ...rest } = outcome.value;
    return { changed: redone, ...rest };
  }

  private result(): HistoryOutput {
    if (this.output === undefined) {
      throw new Error('MoveHistoryTestAPI: call a when method first');
    }
    return this.output;
  }
}
