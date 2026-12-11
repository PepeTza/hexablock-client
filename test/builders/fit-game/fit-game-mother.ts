import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import { CommandHistory } from '@domain/engine/commands/command-history';
import type { DomainEvent } from '@domain/engine/events/domain-event';
import { GameEngine } from '@domain/engine/game/game-engine';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { loadHexPieceCatalog } from '@domain/engine/hex/hex-piece-catalog';
import { Piece } from '@domain/engine/pieces/piece';
import { PieceShape } from '@domain/engine/pieces/piece-shape';
import { startFitGame } from '@domain/variants/hexa-fit/fit-game';
import {
  FitRules,
  type FitMove,
  type FitRejectionReason,
} from '@domain/variants/hexa-fit/fit-rules';
import type { FitState, PieceId } from '@domain/variants/hexa-fit/fit-state';

import {
  type TwoCellCoord,
  TwoCellLineGeometry,
} from '../board/two-cell-geometry';

export type FitGeometry = 'hexagonal' | 'two-cell line';

/** The figures a test plays on; their cells are named in this order. */
export type FitFigure =
  /** West, centre and east. */
  | 'a row of three'
  /** Centre and east (both cells of the two-cell line). */
  | 'two cells'
  /** The centre (the near cell of the two-cell line). */
  | 'one cell'
  /** The cells a pair covers from the centre: centre and south-west. */
  | 'the pair footprint'
  /** The pair footprint, then the west cell its quarter turn covers. */
  | 'the pair footprint and its turn'
  /** The cells a quarter-turned pair covers from `(2, -1)`. */
  | 'the turned pair footprint'
  /** Centre, west and south-west. */
  | 'a corner of three';

/** A piece of the tray: a single cell, a pair, or a pair turned once. */
export type FitPieceShape = 'single' | 'pair' | 'turned pair';

export type FitCell = 'first cell' | 'second cell' | 'third cell';

export interface FitGameOverrides {
  readonly geometry?: FitGeometry;
  readonly figure?: FitFigure;
  /** The tray, in order: the first is the first piece. */
  readonly pieces?: readonly FitPieceShape[];
}

/** A Hexa Fit session on any geometry. */
export type FitGame<TCoord extends ICoord = ICoord> = GameEngine<
  PieceId,
  TCoord,
  FitMove<TCoord>,
  FitState<TCoord>,
  DomainEvent,
  FitRejectionReason
>;

/** A Fit session with the figure's cells by name, in the figure's order. */
export interface FitPositionOn<
  TCoord extends ICoord,
  TName extends FitGeometry = FitGeometry,
> {
  readonly geometry: TName;
  readonly game: FitGame<TCoord>;
  readonly cells: ReadonlyMap<FitCell, TCoord>;
}

/** Either geometry, told apart by `geometry`. */
export type FitPosition =
  | FitPositionOn<HexCoord, 'hexagonal'>
  | FitPositionOn<TwoCellCoord, 'two-cell line'>;

type CellAt = readonly [number, number];

const CELL_NAMES: readonly FitCell[] = [
  'first cell',
  'second cell',
  'third cell',
];

const HEX_FIGURES: Readonly<Record<FitFigure, readonly CellAt[]>> = {
  'a row of three': [
    [-1, 0],
    [0, 0],
    [1, 0],
  ],
  'two cells': [
    [0, 0],
    [1, 0],
  ],
  'one cell': [[0, 0]],
  'the pair footprint': [
    [0, 0],
    [-1, 1],
  ],
  'the pair footprint and its turn': [
    [0, 0],
    [-1, 1],
    [-1, 0],
  ],
  'the turned pair footprint': [
    [2, -1],
    [1, -1],
  ],
  'a corner of three': [
    [0, 0],
    [-1, 0],
    [-1, 1],
  ],
};

/** The figures that fit on the two-cell line: how many cells, from the near end. */
const LINE_FIGURES: Partial<Record<FitFigure, number>> = {
  'two cells': 2,
  'one cell': 1,
};

const CATALOG = loadHexPieceCatalog();
const PAIR = Piece.of(CATALOG.get('p2-01'));
const HEX_PIECES: Readonly<Record<FitPieceShape, Piece<HexCoord>>> = {
  single: Piece.of(CATALOG.get('p1-01')),
  pair: PAIR,
  'turned pair': PAIR.rotate(1),
};

/**
 * Object Mother (test data): Hexa Fit sessions, the aggregate of the variant.
 * `aFitGame` is the neutral actor: a hexagonal row of three cells with three
 * single-cell pieces. `build` is the only assembler: on the hexagonal board
 * it starts the session through `startFitGame`; on the two-cell line, which
 * `startFitGame` cannot build, it wires `FitRules` the same way. It refuses
 * test data that makes no sense: a figure or a piece the geometry does not
 * have.
 */
export class FitGameMother {
  static aFitGame(overrides: FitGameOverrides = {}): FitPosition {
    return FitGameMother.build({
      geometry: overrides.geometry ?? 'hexagonal',
      figure: overrides.figure ?? 'a row of three',
      pieces: overrides.pieces ?? ['single', 'single', 'single'],
    });
  }

  private static build(data: Required<FitGameOverrides>): FitPosition {
    if (data.geometry === 'hexagonal') {
      const cells = HEX_FIGURES[data.figure].map(
        ([q, r]) => new HexCoord(q, r),
      );
      return {
        geometry: 'hexagonal',
        game: startFitGame(
          BoardShape.of(cells),
          data.pieces.map((piece) => HEX_PIECES[piece]),
        ),
        cells: named(cells),
      };
    }

    const size = LINE_FIGURES[data.figure];
    if (size === undefined || data.pieces.some((p) => p !== 'single')) {
      throw new Error(
        `FitGameMother: refused ${data.figure} or a piece other than single on the two-cell line`,
      );
    }
    // The same wiring as `startFitGame` (fit-game.ts), on the two-cell line:
    // keep both in step when the session start changes.
    const geometry = new TwoCellLineGeometry();
    const cells = geometry.cells.slice(0, size);
    const single = Piece.of(
      PieceShape.of('single', [geometry.origin], geometry),
    );
    const game: FitGame<TwoCellCoord> = GameEngine.start({
      board: new Board<PieceId, TwoCellCoord>(BoardShape.of(cells), geometry),
      state: {
        score: 0,
        moveCount: 0,
        placedPieces: [],
        pendingPieces: data.pieces.map((_, id) => ({ id, piece: single })),
      },
      rules: new FitRules<TwoCellCoord>({ pointsFor: () => 0 }),
      seed: null,
      history: CommandHistory.unlimited<FitMove<TwoCellCoord>>(),
    });
    return { geometry: 'two-cell line', game, cells: named(cells) };
  }
}

function named<TCoord extends ICoord>(
  cells: readonly TCoord[],
): ReadonlyMap<FitCell, TCoord> {
  const byName = new Map<FitCell, TCoord>();
  cells.forEach((cell, index) => {
    const name = CELL_NAMES[index];
    if (name === undefined) {
      throw new Error('FitGameMother: refused a figure with unnamed cells');
    }
    byName.set(name, cell);
  });
  return byName;
}
