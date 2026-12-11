import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import { GameEngine } from '@domain/engine/game/game-engine';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexAxis, HexGeometry } from '@domain/engine/hex/hex-geometry';
import { loadHexPieceCatalog } from '@domain/engine/hex/hex-piece-catalog';
import { FixedPieceSource } from '@domain/engine/pieces/fixed-piece-source';
import { Piece } from '@domain/engine/pieces/piece';
import type { IPieceSource } from '@domain/engine/pieces/piece-source';
import {
  type PieceGeometry,
  PieceShape,
} from '@domain/engine/pieces/piece-shape';
import { Snapshot } from '@domain/engine/state/snapshot';
import {
  LinesGameRules,
  type LinesGameState,
  type LinesRejectionReason,
  type PlacePieceMove,
} from '@domain/variants/hexa-lines/lines-game';
import { LinesScoringPolicy } from '@domain/variants/hexa-lines/lines-scoring-policy';
import type { LineCleared } from '@domain/variants/hexa-lines/resolve-lines';

import { MONOMINO } from './lines-game-mother';
import { TwoCellCoord, TwoCellLineGeometry } from '../board/two-cell-geometry';

export type LineGeometry = 'hexagonal' | 'two-cell line';
export type HexAxisName = keyof typeof HexAxis;

export interface LineOneCellShortOverrides {
  readonly geometry?: LineGeometry;
  /** The hexagonal line's axis, through the edge cell `(0, -4)`. */
  readonly axis?: HexAxisName;
  /** The player's streak of consecutive clears before the placement. */
  readonly streak?: number;
}

/** A Lines game in a fixed position, with the cells the test plays on. */
export interface LinesPosition<
  TCoord extends ICoord,
  TName extends LineGeometry = LineGeometry,
> {
  readonly geometry: TName;
  readonly game: GameEngine<
    string,
    TCoord,
    PlacePieceMove<TCoord>,
    LinesGameState<TCoord>,
    LineCleared<TCoord>,
    LinesRejectionReason
  >;
  /** The cells about to be cleared. */
  readonly cleared: readonly TCoord[];
  /** The empty cell that completes them. */
  readonly gap: TCoord;
  /** A cell of the line other than the gap. */
  readonly nearEnd: TCoord;
  /** Taken cells outside the lines, which must survive the clear. */
  readonly survivors: readonly TCoord[];
}

/** Either geometry, told apart by `geometry`. */
export type AnyLinesPosition =
  | LinesPosition<HexCoord, 'hexagonal'>
  | LinesPosition<TwoCellCoord, 'two-cell line'>;

interface PositionBoard<TCoord extends ICoord, TName extends LineGeometry> {
  readonly name: TName;
  readonly geometry: PieceGeometry<TCoord>;
  readonly cells: readonly TCoord[];
  /** Every line to fill, from its near end. */
  readonly lines: readonly (readonly TCoord[])[];
  readonly gap: TCoord;
  readonly survivors: readonly TCoord[];
  readonly monomino: PieceShape<TCoord>;
}

const HEX_RADIUS = 4;
const TRAY_SIZE = 3;
/** Enough monominoes for the tray and one refill. */
const MONOMINOES_DEALT = 2 * TRAY_SIZE;
const PLACED_COLOR = 'teal';
const SEED = 7;

/**
 * Object Mother (test data): Hexa Lines in fixed positions, with only
 * monominoes in the tray, so one placement decides what clears (RN-09).
 * `aLineOneCellShort` is the neutral actor: one line full but for its last
 * cell, on the hexagonal board or on a two-cell line, which proves the rules
 * depend on `PieceGeometry` only (RNF-01, RNF-14).
 * `threeCrossingLinesOneCellShort` is the three hexagonal axes through the
 * centre, full but for the centre. `build` is generic over the coordinate
 * (a separate Mother from `LinesGameMother`, which starts through
 * `createLinesGame` on hexagons only) and refuses a gap outside the lines.
 */
export class LinesPositionMother {
  static aLineOneCellShort(
    overrides: LineOneCellShortOverrides = {},
  ): AnyLinesPosition {
    const streak = overrides.streak ?? 0;
    if (overrides.geometry === 'two-cell line') {
      const geometry = new TwoCellLineGeometry();
      return LinesPositionMother.build(
        {
          name: 'two-cell line',
          geometry,
          cells: geometry.cells,
          lines: [geometry.cells],
          gap: geometry.cells[1] ?? geometry.origin,
          survivors: [],
          monomino: PieceShape.of('unit', [geometry.origin], geometry),
        },
        streak,
      );
    }
    const geometry = new HexGeometry();
    const board = hexBoard(geometry);
    const line = board.line(
      new HexCoord(0, -HEX_RADIUS),
      HexAxis[overrides.axis ?? 'R'],
    );
    return LinesPositionMother.build(
      {
        name: 'hexagonal',
        geometry,
        cells: board.shape.coords,
        lines: [line],
        gap: line[line.length - 1] ?? HexCoord.ORIGIN,
        survivors: [],
        monomino: loadHexPieceCatalog().get(MONOMINO),
      },
      streak,
    );
  }

  static threeCrossingLinesOneCellShort(): LinesPosition<
    HexCoord,
    'hexagonal'
  > {
    const geometry = new HexGeometry();
    const board = hexBoard(geometry);
    return LinesPositionMother.build(
      {
        name: 'hexagonal',
        geometry,
        cells: board.shape.coords,
        lines: geometry.axes.map((axis) => board.line(HexCoord.ORIGIN, axis)),
        gap: HexCoord.ORIGIN,
        survivors: [new HexCoord(1, 1)],
        monomino: loadHexPieceCatalog().get(MONOMINO),
      },
      0,
    );
  }

  private static build<TCoord extends ICoord, TName extends LineGeometry>(
    position: PositionBoard<TCoord, TName>,
    streak: number,
  ): LinesPosition<TCoord, TName> {
    const gapKey = position.gap.key();
    const lines = position.lines.filter((line) =>
      line.some((cell) => cell.key() === gapKey),
    );
    if (lines.length !== position.lines.length) {
      throw new Error('LinesPositionMother: refused a gap outside a line');
    }
    const board = new Board<string, TCoord>(
      BoardShape.of(position.cells),
      position.geometry,
    );
    const cleared = new Map<string, TCoord>();
    lines.flat().forEach((cell) => cleared.set(cell.key(), cell));
    [...cleared.values(), ...position.survivors]
      .filter((cell) => cell.key() !== gapKey)
      .forEach((cell) => board.place(cell, PLACED_COLOR));

    const source: IPieceSource<Piece<TCoord>> = new FixedPieceSource(
      Array.from({ length: MONOMINOES_DEALT }, () =>
        Piece.of(position.monomino),
      ),
    );
    const game = GameEngine.start({
      board,
      state: {
        moveCount: 0,
        score: 0,
        streak,
        tray: source.draw(TRAY_SIZE),
        source: Snapshot.of(source),
      },
      rules: new LinesGameRules<TCoord>(
        new LinesScoringPolicy(),
        TRAY_SIZE,
        PLACED_COLOR,
      ),
      seed: SEED,
    });
    const firstLine = lines[0] ?? [];
    return {
      geometry: position.name,
      game,
      cleared: [...cleared.values()],
      gap: position.gap,
      nearEnd: firstLine.find((cell) => cell.key() !== gapKey) ?? position.gap,
      survivors: position.survivors,
    };
  }
}

function hexBoard(geometry: HexGeometry): Board<string, HexCoord> {
  return new Board<string, HexCoord>(
    BoardShape.ofRadius(geometry, HEX_RADIUS),
    geometry,
  );
}
