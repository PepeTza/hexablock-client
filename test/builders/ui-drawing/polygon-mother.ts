import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { HexCoord } from '@domain/engine/hex/hex-coord';

import { SquareCorners } from './square-corners';

const SQUARE_SIZE = 20;
const SQUARE_ORIGIN: BoardPoint = { x: 50, y: 60 };
const HEXAGON_ORIGIN: BoardPoint = { x: 40, y: 40 };

/**
 * Object Mother (test data): the outline of a cell, as the corners the UI
 * helpers draw. Squares sit side by side in `column`s; the hexagon comes
 * from the real `HexBoardProjection`. Every actor is static and goes
 * through `build`, which refuses a corner that is not a number.
 */
export class PolygonMother {
  /** A square of 20 whose first column is centred on (50, 60). */
  static aSquare(column = 0): readonly BoardPoint[] {
    return PolygonMother.build(
      new SquareCorners(SQUARE_SIZE).cornersAt({
        x: SQUARE_ORIGIN.x + column * SQUARE_SIZE,
        y: SQUARE_ORIGIN.y,
      }),
    );
  }

  /** The pointy-top hexagon of size 20 on the origin cell. */
  static aHexagon(): readonly BoardPoint[] {
    return PolygonMother.build(
      new HexBoardProjection(HEXAGON_ORIGIN, SQUARE_SIZE).cornersOf(
        HexCoord.ORIGIN,
      ),
    );
  }

  /** A square so small that no symbol fits inside it. */
  static aTinySquare(): readonly BoardPoint[] {
    return PolygonMother.build(new SquareCorners(1).cornersAt(SQUARE_ORIGIN));
  }

  /** Two corners: a line, not a polygon. */
  static aSegment(): readonly BoardPoint[] {
    return PolygonMother.build(PolygonMother.aSquare().slice(0, 2));
  }

  static noCorners(): readonly BoardPoint[] {
    return PolygonMother.build([]);
  }

  private static build(corners: readonly BoardPoint[]): readonly BoardPoint[] {
    if (
      corners.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))
    ) {
      throw new Error('PolygonMother: refused a corner that is not a number');
    }
    return corners;
  }
}

/** The outlines the tests draw: a polygon, or fewer than three corners. */
export type PolygonShape = 'hexagon' | 'square' | 'segment' | 'none';

/** The polygon of a shape; squares go in the given column. */
export function polygonOf(shape: PolygonShape, column = 0) {
  if (shape === 'hexagon') return PolygonMother.aHexagon();
  if (shape === 'square') return PolygonMother.aSquare(column);
  if (shape === 'segment') return PolygonMother.aSegment();
  return PolygonMother.noCorners();
}
