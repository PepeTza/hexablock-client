import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { IMergeable } from '@domain/engine/board/mergeable';
import { CommandHistory } from '@domain/engine/commands/command-history';
import { GameEngine } from '@domain/engine/game/game-engine';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { Direction } from '@domain/engine/geometry/direction';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexDirection, HexGeometry } from '@domain/engine/hex/hex-geometry';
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

import {
  GridCoord,
  SQUARE_EAST,
  SquareGridGeometry,
} from '../board/square-grid-geometry';
import { LetterTile } from './letter-tile';

export type LineGeometry = 'hexagonal' | 'square';

/** A cell of the line, from the near end; `null` is an empty cell. */
export type LineCell<T> = T | null;

export interface NumberLineOverrides {
  readonly geometry?: LineGeometry;
  readonly length?: number;
  readonly tiles?: readonly LineCell<number>[];
  readonly nextTile?: number;
  readonly targetTile?: number;
}

export interface LetterLineOverrides {
  readonly geometry?: LineGeometry;
  readonly letters?: readonly LineCell<string>[];
}

/** A Merge game on a straight line, with the way to its far end. */
export interface MergeLine<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
  TTarget,
  TName extends LineGeometry = LineGeometry,
> {
  readonly geometry: TName;
  readonly game: GameEngine<
    TCell,
    TCoord,
    SlideMove,
    MergeState,
    MergeEvent<TCoord, TCell, TTarget>,
    MergeRejectionReason
  >;
  /** The line's cells, from the near end to the far end. */
  readonly cells: readonly TCoord[];
  readonly towardsTheFarEnd: Direction;
}

/** Either geometry, told apart by `geometry`. */
export type AnyMergeLine<TCell extends IMergeable<TCell>, TTarget> =
  | MergeLine<HexCoord, TCell, TTarget, 'hexagonal'>
  | MergeLine<GridCoord, TCell, TTarget, 'square'>;

interface LineBoard<TCoord extends ICoord, TName extends LineGeometry> {
  readonly name: TName;
  readonly geometry: IBoardGeometry<TCoord>;
  readonly cells: readonly TCoord[];
  readonly towardsTheFarEnd: Direction;
}

interface Rules<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
  TTarget,
> {
  readonly cells: readonly LineCell<TCell>[];
  readonly seed: number;
  readonly scoring: IScoringPolicy<MergeResolution<TCoord, TCell>>;
  readonly spawn: TCell;
  readonly target: IMergeTargetSpec<TCell, TTarget>;
}

const DEFAULT_LENGTH = 4;
/** The letter game's rules: 10 points a merge, the target is C. */
export const LETTER_POINTS_PER_MERGE = 10;
export const LETTER_TARGET = 'C';
const SEED = 7;

/**
 * Object Mother (test data): Hexa Merge rules on a straight line of cells, in
 * the hexagonal geometry (a row towards EAST) or a row of the square grid
 * (towards its EAST). The same rules on both prove they depend on
 * `IBoardGeometry` and on the `IMergeable` bound only (RNF-01, RNF-14),
 * with numbers or letters.
 * `aNumberLine` is the neutral actor: two 2s at the near end of four cells.
 * `build` is generic over the coordinate and the cell type and refuses more
 * tiles than cells.
 */
export class MergeLineMother {
  static aNumberLine(
    overrides: NumberLineOverrides = {},
  ): AnyMergeLine<Tile, number> {
    const length = overrides.length ?? DEFAULT_LENGTH;
    const tiles = (overrides.tiles ?? [2, 2]).map((value) =>
      value === null ? null : new Tile(value),
    );
    const target = tileTargetSpec(overrides.targetTile);
    const spawn = new Tile(overrides.nextTile ?? 2);
    return overrides.geometry === 'square'
      ? MergeLineMother.build(squareLine(length), {
          cells: tiles,
          seed: SEED,
          scoring: new MergeScoringPolicy<GridCoord>(),
          spawn,
          target,
        })
      : MergeLineMother.build(hexRow(length), {
          cells: tiles,
          seed: SEED,
          scoring: new MergeScoringPolicy<HexCoord>(),
          spawn,
          target,
        });
  }

  /**
   * Letter tiles (A + A -> B) on four cells; `LETTER_POINTS_PER_MERGE` a
   * merge, target `LETTER_TARGET`, spawns A.
   */
  static aLetterLine(
    overrides: LetterLineOverrides = {},
  ): AnyMergeLine<LetterTile, string> {
    const cells = (overrides.letters ?? ['B', 'B']).map((letter) =>
      letter === null ? null : new LetterTile(letter),
    );
    const rules = {
      cells,
      seed: SEED,
      scoring: {
        pointsFor: ({ merges }: { merges: readonly unknown[] }) =>
          merges.length * LETTER_POINTS_PER_MERGE,
      },
      spawn: new LetterTile('A'),
      target: {
        target: LETTER_TARGET,
        isReached: (tile: LetterTile) => tile.letter === LETTER_TARGET,
      },
    };
    return overrides.geometry === 'square'
      ? MergeLineMother.build(squareLine(DEFAULT_LENGTH), rules)
      : MergeLineMother.build(hexRow(DEFAULT_LENGTH), rules);
  }

  private static build<
    TCoord extends ICoord,
    TCell extends IMergeable<TCell>,
    TTarget,
    TName extends LineGeometry,
  >(
    line: LineBoard<TCoord, TName>,
    rules: Rules<TCoord, TCell, TTarget>,
  ): MergeLine<TCoord, TCell, TTarget, TName> {
    if (rules.cells.length > line.cells.length) {
      throw new Error('MergeLineMother: refused more tiles than cells');
    }
    const board = new Board<TCell, TCoord>(
      BoardShape.of(line.cells),
      line.geometry,
    );
    line.cells.forEach((coord, index) => {
      const cell = rules.cells[index];
      if (cell !== undefined && cell !== null) board.place(coord, cell);
    });
    const game = GameEngine.start({
      board,
      state: {
        score: 0,
        moveCount: 0,
        targetReached: false,
        source: Snapshot.of(new SeededRandom(rules.seed)),
      },
      rules: new MergeRules<TCoord, TCell, TTarget>(
        rules.scoring,
        [{ item: rules.spawn, weight: 1 }],
        rules.target,
      ),
      seed: rules.seed,
      history: new CommandHistory<SlideMove>({
        allowancePerMove: 1,
        allowRedo: false,
      }),
    });
    return {
      geometry: line.name,
      game,
      cells: line.cells,
      towardsTheFarEnd: line.towardsTheFarEnd,
    };
  }
}

function hexRow(length: number): LineBoard<HexCoord, 'hexagonal'> {
  return {
    name: 'hexagonal',
    geometry: new HexGeometry(),
    cells: Array.from({ length }, (_, q) => new HexCoord(q, 0)),
    towardsTheFarEnd: HexDirection.EAST,
  };
}

function squareLine(length: number): LineBoard<GridCoord, 'square'> {
  return {
    name: 'square',
    geometry: new SquareGridGeometry(),
    cells: Array.from({ length }, (_, x) => new GridCoord(x, 0)),
    towardsTheFarEnd: SQUARE_EAST,
  };
}
