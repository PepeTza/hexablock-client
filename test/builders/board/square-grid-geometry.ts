import { Axis } from '@domain/engine/geometry/axis';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import { Direction } from '@domain/engine/geometry/direction';

/** A square cell of the grid, by column `x` and row `y`. */
export class GridCoord implements ICoord {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}

  key(): string {
    return `${this.x},${this.y}`;
  }
}

/** The way along a row, to the next column. */
export const SQUARE_EAST = new Direction('EAST');
const SOUTH = new Direction('SOUTH');
const WEST = new Direction('WEST');
const NORTH = new Direction('NORTH');
const STEP = new Map([
  [SQUARE_EAST, [1, 0]],
  [SOUTH, [0, 1]],
  [WEST, [-1, 0]],
  [NORTH, [0, -1]],
]);

/**
 * A square grid where each cell has four neighbours: a board with no hexagon
 * at all. Proves a variant's rules depend on `IBoardGeometry` only (OCP,
 * RNF-14). `cells` is the 3 x 3 figure the tests play on.
 */
export class SquareGridGeometry implements IBoardGeometry<GridCoord> {
  readonly origin = new GridCoord(0, 0);
  readonly directions = [SQUARE_EAST, SOUTH, WEST, NORTH];
  readonly axes = [new Axis('ROW')];

  /** The 3 x 3 figure: `x` and `y` from 0 to 2, row by row. */
  readonly cells: readonly GridCoord[] = [0, 1, 2].flatMap((y) =>
    [0, 1, 2].map((x) => new GridCoord(x, y)),
  );

  neighbour(coord: GridCoord, direction: Direction): GridCoord {
    const [dx = 0, dy = 0] = STEP.get(direction) ?? [];
    return new GridCoord(coord.x + dx, coord.y + dy);
  }

  neighbours(coord: GridCoord): GridCoord[] {
    return this.directions.map((direction) => this.neighbour(coord, direction));
  }

  line(): GridCoord[] {
    return [];
  }

  ring(): GridCoord[] {
    return [];
  }

  translate(coord: GridCoord): GridCoord {
    return coord;
  }
}
