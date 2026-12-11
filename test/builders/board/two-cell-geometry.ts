import { Axis } from '@domain/engine/geometry/axis';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { Direction } from '@domain/engine/geometry/direction';
import type { PieceGeometry } from '@domain/engine/pieces/piece-shape';

/** A cell of the two-cell line, numbered by its column (0 or 1). */
export class TwoCellCoord implements ICoord {
  constructor(readonly column: number) {}

  key(): string {
    return String(this.column);
  }
}

/**
 * The smallest non-hexagonal board a variant's rules can run on: two cells,
 * one axis, no rotation. Proves the Lines and Fit rules depend on
 * `PieceGeometry` only (RNF-01, RNF-14).
 */
export class TwoCellLineGeometry implements PieceGeometry<TwoCellCoord> {
  readonly origin = new TwoCellCoord(0);
  readonly directions: readonly Direction[] = [];
  readonly axes: readonly Axis[] = [new Axis('row')];
  readonly rotationSteps = 1;

  /** Both cells, from the near end. */
  readonly cells = [this.origin, new TwoCellCoord(1)];

  neighbour(): TwoCellCoord {
    throw new RangeError('The two-cell line has no directions');
  }

  /** The two cells touch: each is the other's only neighbour. */
  neighbours(coord: TwoCellCoord): TwoCellCoord[] {
    return this.cells.filter(
      (cell) => Math.abs(cell.column - coord.column) === 1,
    );
  }

  line(
    coord: TwoCellCoord,
    _axis: Axis,
    isInside: (cell: TwoCellCoord) => boolean,
  ): TwoCellCoord[] {
    return isInside(coord) ? this.cells.filter(isInside) : [];
  }

  ring(centre: TwoCellCoord, radius: number): TwoCellCoord[] {
    return radius === 0 ? [centre] : [];
  }

  translate(
    coord: TwoCellCoord,
    from: TwoCellCoord,
    to: TwoCellCoord,
  ): TwoCellCoord {
    return new TwoCellCoord(coord.column - from.column + to.column);
  }

  rotate(coord: TwoCellCoord): TwoCellCoord {
    return coord;
  }
}
