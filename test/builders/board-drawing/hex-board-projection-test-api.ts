import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';

/** Index of the bottom corner: corners go clockwise from the upper right. */
const BOTTOM_CORNER = 2;

/**
 * Testing API: the pointy-top hex grid projected on screen and read back
 * from a pointer (`HexBoardProjection`, D-21). `given` records the cell size
 * and the origin; `when` builds the projection and projects a cell, corners
 * around a point, every cell of a board or a pointer; `then` checks the
 * points or cells found.
 */
export class HexBoardProjectionTestAPI {
  private size = 8;
  private origin: BoardPoint = { x: 0, y: 0 };
  private center: BoardPoint | undefined;
  private corners: readonly BoardPoint[] | undefined;
  private expectedCells: readonly HexCoord[] | undefined;
  private foundCells: readonly HexCoord[] | undefined;
  private failure: unknown;

  givenACellSizeOf(size: number): this {
    this.size = size;
    return this;
  }

  givenTheOriginAt(x: number, y: number): this {
    this.origin = { x, y };
    return this;
  }

  whenTheCornersOfTheCellAreProjected(
    q: number,
    r: number,
    scale?: number,
  ): this {
    const projection = this.projection();
    const coord = new HexCoord(q, r);
    this.center = projection.centerOf(coord);
    this.corners = projection.cornersOf(coord, scale);
    return this;
  }

  whenCornersAreProjectedAround(x: number, y: number, scale: number): this {
    this.center = { x, y };
    this.corners = this.projection().cornersAt(this.center, scale);
    return this;
  }

  /** Each cell's centre is read back as a pointer. */
  whenEveryCellOfABoardOfRadiusIsReadBack(radius: number): this {
    const projection = this.projection();
    this.expectedCells = BoardShape.ofRadius(new HexGeometry(), radius).coords;
    this.foundCells = this.expectedCells.map((coord) =>
      projection.coordAt(projection.centerOf(coord)),
    );
    return this;
  }

  whenThePointerIsAt(x: number, y: number): this {
    this.foundCells = [this.projection().coordAt({ x, y })];
    return this;
  }

  whenTheProjectionIsBuilt(): this {
    try {
      this.projection();
    } catch (error: unknown) {
      this.failure = error;
    }
    return this;
  }

  /** Six corners at one cell size, pointy top: the 3rd is straight down. */
  thenTheCornersArePointyTop(): this {
    const { center, corners } = this.projected();
    const half = this.size / 2;
    const halfWidth = half * Math.sqrt(3);
    const offsets = [
      [halfWidth, -half],
      [halfWidth, half],
      [0, this.size],
      [-halfWidth, half],
      [-halfWidth, -half],
      [0, -this.size],
    ];
    expect(corners).toHaveLength(6);
    corners.forEach(({ x, y }, index) => {
      const [dx = 0, dy = 0] = offsets[index] ?? [];
      expect(x - center.x).toBeCloseTo(dx);
      expect(y - center.y).toBeCloseTo(dy);
    });
    return this;
  }

  /** Six corners, each `distance` from the centre. */
  thenEveryCornerIsAt(distance: number): this {
    const { center, corners } = this.projected();
    expect(corners).toHaveLength(6);
    for (const corner of corners) {
      expect(Math.hypot(corner.x - center.x, corner.y - center.y)).toBeCloseTo(
        distance,
      );
    }
    return this;
  }

  thenTheBottomCornerIsBelowTheCentreBy(distance: number): this {
    const { center, corners } = this.projected();
    expect(corners[BOTTOM_CORNER]?.x).toBeCloseTo(center.x);
    expect(corners[BOTTOM_CORNER]?.y).toBeCloseTo(center.y + distance);
    return this;
  }

  /** Every cell was read back as itself, `count` cells in all. */
  thenEveryCellIsFoundAgain(count: number): this {
    expect(this.foundCells).toEqual(this.expectedCells);
    expect(this.foundCells).toHaveLength(count);
    return this;
  }

  thenThePointerIsOnTheCell(q: number, r: number): this {
    expect(this.foundCells).toEqual([new HexCoord(q, r)]);
    return this;
  }

  thenItIsRefusedWith(type: new (...args: never[]) => Error): this {
    expect(this.failure).toBeInstanceOf(type);
    return this;
  }

  private projection(): HexBoardProjection {
    return new HexBoardProjection(this.origin, this.size);
  }

  private projected(): {
    readonly center: BoardPoint;
    readonly corners: readonly BoardPoint[];
  } {
    if (this.center === undefined || this.corners === undefined) {
      throw new Error('HexBoardProjectionTestAPI: project some corners first');
    }
    return { center: this.center, corners: this.corners };
  }
}
