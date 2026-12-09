import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { IMergeable } from '@domain/engine/board/mergeable';
import { CommandHistory } from '@domain/engine/commands/command-history';
import { GameEngine } from '@domain/engine/game/game-engine';
import type { IScoringPolicy } from '@domain/engine/scoring/scoring-policy';
import { SeededRandom } from '@domain/engine/random/seeded-random';
import { Snapshot } from '@domain/engine/state/snapshot';
import { tileTargetSpec } from '@domain/variants/hexa-merge/merge-game';
import {
  type IMergeTargetSpec,
  type MergeEvent,
  type MergeRejectionReason,
  MergeRules,
  type MergeState,
} from '@domain/variants/hexa-merge/merge-rules';
import { MergeScoringPolicy } from '@domain/variants/hexa-merge/merge-scoring-policy';
import type { MergeResolution } from '@domain/variants/hexa-merge/merge-tiles';
import type { SlideMove } from '@domain/variants/hexa-merge/slide-tiles';
import { Tile } from '@domain/variants/hexa-merge/tile';

import { LineSquareGeometry, SquareCoord } from '../square-geometry';
import { LetterTile } from './letter-tile';

export type SquareLineGame<
  TCell extends IMergeable<TCell>,
  TTarget = number,
> = GameEngine<
  TCell,
  SquareCoord,
  SlideMove,
  MergeState,
  MergeEvent<SquareCoord, TCell, TTarget>,
  MergeRejectionReason
>;

const LINE_LENGTH = 3;

interface BuildData<TCell extends IMergeable<TCell>, TTarget> {
  readonly cells: readonly TCell[];
  readonly seed: number;
  readonly scoring: IScoringPolicy<MergeResolution<SquareCoord, TCell>>;
  readonly spawn: TCell;
  readonly target: IMergeTargetSpec<TCell, TTarget>;
}

/**
 * Object Mother (test data): Hexa Merge rules played on a three-cell square
 * line instead of a hexagon. It proves the rules depend on the board geometry
 * and on the `IMergeable` bound only (RNF-01), with numbered tiles or with
 * letters. `build` is generic over the cell type and refuses a line that
 * does not fit the board.
 */
export class SquareLineMergeMother {
  /** Numbered tiles from the left end; the game spawns 4s. */
  static aNumberLine(values: readonly number[] = [2, 2]): SquareLineGame<Tile> {
    return SquareLineMergeMother.build({
      cells: values.map((value) => new Tile(value)),
      seed: 7,
      scoring: new MergeScoringPolicy<SquareCoord>(),
      spawn: new Tile(4),
      target: tileTargetSpec(),
    });
  }

  /** Letter tiles from the left end (A + A -> B); 10 points a merge, target C. */
  static aLetterLine(
    letters: readonly string[] = ['B', 'B'],
  ): SquareLineGame<LetterTile, string> {
    return SquareLineMergeMother.build({
      cells: letters.map((letter) => new LetterTile(letter)),
      seed: 11,
      scoring: { pointsFor: ({ merges }) => merges.length * 10 },
      spawn: new LetterTile('A'),
      target: { target: 'C', isReached: (tile) => tile.letter === 'C' },
    });
  }

  private static build<TCell extends IMergeable<TCell>, TTarget>(
    data: BuildData<TCell, TTarget>,
  ): SquareLineGame<TCell, TTarget> {
    if (data.cells.length > LINE_LENGTH) {
      throw new Error('SquareLineMergeMother: refused more tiles than cells');
    }
    const coords = Array.from(
      { length: LINE_LENGTH },
      (_, x) => new SquareCoord(x, 0),
    );
    const board = new Board<TCell, SquareCoord>(
      BoardShape.of(coords),
      new LineSquareGeometry(),
    );
    data.cells.forEach((cell, x) => board.place(new SquareCoord(x, 0), cell));
    return GameEngine.start({
      board,
      state: {
        score: 0,
        moveCount: 0,
        targetReached: false,
        source: Snapshot.of(new SeededRandom(data.seed)),
      },
      rules: new MergeRules<SquareCoord, TCell, TTarget>(
        data.scoring,
        [{ item: data.spawn, weight: 1 }],
        data.target,
      ),
      seed: data.seed,
      history: new CommandHistory<SlideMove>({
        allowancePerMove: 1,
        allowRedo: false,
      }),
    });
  }
}
