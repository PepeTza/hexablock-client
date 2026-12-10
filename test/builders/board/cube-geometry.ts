import { Axis } from '@domain/engine/geometry/axis';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import { Direction } from '@domain/engine/geometry/direction';

/** Sample cell types matching the variants: Color, PieceId, ColorStack, Tile. */
export type TestColor = 'red' | 'blue';
export type TestPieceId = number;
export class TestColorStack {
  constructor(readonly chips: readonly TestColor[]) {}
}
export class TestTile {
  constructor(readonly value: number) {}
}

export type CellKind = 'color' | 'piece-id' | 'color-stack' | 'tile';
export type CellValue = TestColor | TestPieceId | TestColorStack | TestTile;

/** Non-hexagonal 3D coordinate for geometry-independence tests (RNF-14). */
export class TestCubeCoord implements ICoord {
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {}

  key(): string {
    return `${this.x},${this.y},${this.z}`;
  }
}

export const CubeAxisZ = new Axis('Z');
export const CubeDirection = Object.freeze({
  POS_X: new Direction('+X'),
  NEG_X: new Direction('-X'),
  POS_Y: new Direction('+Y'),
  NEG_Y: new Direction('-Y'),
  POS_Z: new Direction('+Z'),
  NEG_Z: new Direction('-Z'),
});

/** Minimal 3D cube geometry for testing `Board` and `BoardShape` without hexagons. */
export class TestCubeGeometry implements IBoardGeometry<TestCubeCoord> {
  readonly origin = new TestCubeCoord(0, 0, 0);
  readonly directions = [
    CubeDirection.POS_X,
    CubeDirection.NEG_X,
    CubeDirection.POS_Y,
    CubeDirection.NEG_Y,
    CubeDirection.POS_Z,
    CubeDirection.NEG_Z,
  ];
  readonly axes = [CubeAxisZ];

  neighbour(coord: TestCubeCoord, direction: Direction): TestCubeCoord {
    switch (direction) {
      case CubeDirection.POS_X:
        return new TestCubeCoord(coord.x + 1, coord.y, coord.z);
      case CubeDirection.NEG_X:
        return new TestCubeCoord(coord.x - 1, coord.y, coord.z);
      case CubeDirection.POS_Y:
        return new TestCubeCoord(coord.x, coord.y + 1, coord.z);
      case CubeDirection.NEG_Y:
        return new TestCubeCoord(coord.x, coord.y - 1, coord.z);
      case CubeDirection.POS_Z:
        return new TestCubeCoord(coord.x, coord.y, coord.z + 1);
      case CubeDirection.NEG_Z:
        return new TestCubeCoord(coord.x, coord.y, coord.z - 1);
      default:
        throw new RangeError(`Unknown cube direction: ${String(direction)}`);
    }
  }

  neighbours(coord: TestCubeCoord): TestCubeCoord[] {
    return this.directions.map((dir) => this.neighbour(coord, dir));
  }

  line(
    coord: TestCubeCoord,
    axis: Axis,
    isInside: (cell: TestCubeCoord) => boolean,
  ): TestCubeCoord[] {
    if (axis !== CubeAxisZ || !isInside(coord)) {
      return [];
    }
    let start = coord;
    while (isInside(this.neighbour(start, CubeDirection.NEG_Z))) {
      start = this.neighbour(start, CubeDirection.NEG_Z);
    }
    const cells: TestCubeCoord[] = [];
    for (
      let cell = start;
      isInside(cell);
      cell = this.neighbour(cell, CubeDirection.POS_Z)
    ) {
      cells.push(cell);
    }
    return cells;
  }

  translate(
    coord: TestCubeCoord,
    from: TestCubeCoord,
    to: TestCubeCoord,
  ): TestCubeCoord {
    return new TestCubeCoord(
      coord.x - from.x + to.x,
      coord.y - from.y + to.y,
      coord.z - from.z + to.z,
    );
  }

  ring(centre: TestCubeCoord, radius: number): TestCubeCoord[] {
    if (radius === 0) {
      return [centre];
    }
    return this.directions.map((dir) => {
      let cell = centre;
      for (let step = 0; step < radius; step++) {
        cell = this.neighbour(cell, dir);
      }
      return cell;
    });
  }
}
