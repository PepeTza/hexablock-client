import type { IMergeable } from '@domain/engine/board/mergeable';
import type { DomainEvent } from '@domain/engine/events/domain-event';

import { SQUARE_RIGHT, SquareCoord } from '../square-geometry';
import {
  type SquareLineGame,
  SquareLineMergeMother,
} from './square-line-merge-mother';

type LineKind =
  | { readonly kind: 'aNumberLine'; readonly values: readonly number[] }
  | { readonly kind: 'aLetterLine'; readonly letters: readonly string[] };

/** What one slide left behind, kept in primitives whatever the cell type. */
interface Outcome {
  readonly applied: boolean;
  readonly rightEnd: string | null;
  readonly score: number;
  readonly targetReached: boolean;
  readonly events: readonly DomainEvent[];
}

/**
 * Testing API: the Hexa Merge rules on a square line, with numbered or letter
 * cells (geometry and cell-type independence). `given` records the line;
 * `when` asks the Mother for it and slides right; `then` holds the assertions.
 */
export class SquareLineMergeTestAPI {
  private line: LineKind = { kind: 'aNumberLine', values: [2, 2] };
  private outcome: Outcome | null = null;

  // GIVEN
  givenNumberTiles(...values: number[]): this {
    this.line = { kind: 'aNumberLine', values };
    return this;
  }

  givenLetterTiles(...letters: string[]): this {
    this.line = { kind: 'aLetterLine', letters };
    return this;
  }

  // WHEN
  whenSlidingRight(): this {
    this.outcome =
      this.line.kind === 'aNumberLine'
        ? slideRight(
            SquareLineMergeMother.aNumberLine(this.line.values),
            (tile) => String(tile.value),
          )
        : slideRight(
            SquareLineMergeMother.aLetterLine(this.line.letters),
            (tile) => tile.letter,
          );
    return this;
  }

  // THEN
  thenTheSlideIsApplied(): this {
    expect(this.result().applied).toBe(true);
    return this;
  }

  thenTheRightEndHolds(cell: string | number): this {
    expect(this.result().rightEnd).toBe(String(cell));
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.result().score).toBe(score);
    return this;
  }

  thenTheTargetIsReached(): this {
    expect(this.result().targetReached).toBe(true);
    expect(
      this.result().events.some((event) => event.type === 'TargetReached'),
    ).toBe(true);
    return this;
  }

  private result(): Outcome {
    if (this.outcome === null)
      throw new Error('SquareLineMergeTestAPI: call whenSlidingRight() first');
    return this.outcome;
  }
}

function slideRight<TCell extends IMergeable<TCell>, TTarget>(
  game: SquareLineGame<TCell, TTarget>,
  show: (cell: TCell) => string,
): Outcome {
  const events: DomainEvent[] = [];
  game.subscribe((event) => events.push(event));
  const result = game.applyMove({ direction: SQUARE_RIGHT });
  game.resolutionDone();
  const rightEnd = game.board.cellAt(new SquareCoord(2, 0));
  return {
    applied: result.kind === 'applied',
    rightEnd: rightEnd === undefined ? null : show(rightEnd),
    score: game.state.score,
    targetReached: game.state.targetReached,
    events,
  };
}
