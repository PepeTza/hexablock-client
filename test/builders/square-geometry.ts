import type {
  BoardPoint,
  IBoardProjection,
} from '@adapters/presentation/board/board-projection';

import { GridCoord } from './board/square-grid-geometry';

/**
 * What the frameworks UI tests still read here: a square cell (the grid's
 * `GridCoord`, under its old name) and its projection. The frameworks
 * migration moves them (#281).
 */
export { GridCoord as SquareCoord };

/** Maps square cells to viewport polygons for presentation tests. */
export class SquareProjection implements IBoardProjection<GridCoord> {
  constructor(
    private readonly origin: BoardPoint,
    private readonly size: number,
  ) {}

  centerOf({ x, y }: GridCoord): BoardPoint {
    return {
      x: this.origin.x + x * this.size,
      y: this.origin.y + y * this.size,
    };
  }

  coordAt({ x, y }: BoardPoint): GridCoord {
    return new GridCoord(
      Math.round((x - this.origin.x) / this.size),
      Math.round((y - this.origin.y) / this.size),
    );
  }

  cornersOf(coord: GridCoord, scale = 1): readonly BoardPoint[] {
    return this.cornersAt(this.centerOf(coord), scale);
  }

  cornersAt({ x, y }: BoardPoint, scale = 1): readonly BoardPoint[] {
    const half = (this.size * scale) / 2;
    return [
      { x: x - half, y: y - half },
      { x: x + half, y: y - half },
      { x: x + half, y: y + half },
      { x: x - half, y: y + half },
    ];
  }
}
