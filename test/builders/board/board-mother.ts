import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';

import {
  type CellKind,
  type CellValue,
  TestColorStack,
  TestCubeCoord,
  TestCubeGeometry,
  TestTile,
} from './cube-geometry';

export type HexCellAt = readonly [number, number];
export type HexPlacement<TCell> = readonly [number, number, TCell];
export type CubePlacement<TCell> = readonly [number, number, number, TCell];

export interface HexBoardOverrides<TCell> {
  readonly radius?: number;
  readonly cells?: readonly HexPlacement<TCell>[];
}

export interface FreeFormBoardOverrides<TCell> {
  readonly coords: readonly HexCellAt[];
  readonly cells?: readonly HexPlacement<TCell>[];
}

export interface CubeBoardOverrides<TCell> {
  readonly radius?: number;
  readonly cells?: readonly CubePlacement<TCell>[];
}

export const DEFAULT_HEX_RADIUS = 2;
export const DEFAULT_CUBE_RADIUS = 1;

const hexGeometry = new HexGeometry();
const cubeGeometry = new TestCubeGeometry();

/**
 * Object Mother (test data): `Board` and `BoardShape` assemblies over
 * hexagonal and 3D cube coordinates. `aHexBoard` is the neutral actor
 * (radius 2); `aFreeFormBoard` builds a custom set of cells; `aCubeBoard`
 * builds a 3D cube board. All three delegate assembly to `build`.
 */
export class BoardMother {
  static aHexBoard<TCell extends NonNullable<unknown>>(
    overrides: HexBoardOverrides<TCell> = {},
  ): Board<TCell, HexCoord> {
    const shape = BoardShape.ofRadius(
      hexGeometry,
      overrides.radius ?? DEFAULT_HEX_RADIUS,
    );
    const cells = (overrides.cells ?? []).map(
      ([q, r, cell]) => [new HexCoord(q, r), cell] as const,
    );
    return BoardMother.build(shape, hexGeometry, cells);
  }

  static aFreeFormBoard<TCell extends NonNullable<unknown>>(
    overrides: FreeFormBoardOverrides<TCell>,
  ): Board<TCell, HexCoord> {
    const shape = BoardShape.of(
      overrides.coords.map(([q, r]) => new HexCoord(q, r)),
    );
    const cells = (overrides.cells ?? []).map(
      ([q, r, cell]) => [new HexCoord(q, r), cell] as const,
    );
    return BoardMother.build(shape, hexGeometry, cells);
  }

  static aCubeBoard<TCell extends NonNullable<unknown>>(
    overrides: CubeBoardOverrides<TCell> = {},
  ): Board<TCell, TestCubeCoord> {
    const shape = BoardShape.ofRadius(
      cubeGeometry,
      overrides.radius ?? DEFAULT_CUBE_RADIUS,
    );
    const cells = (overrides.cells ?? []).map(
      ([x, y, z, cell]) => [new TestCubeCoord(x, y, z), cell] as const,
    );
    return BoardMother.build(shape, cubeGeometry, cells);
  }

  private static build<
    TCell extends NonNullable<unknown>,
    TCoord extends ICoord,
  >(
    shape: BoardShape<TCoord>,
    geometry: IBoardGeometry<TCoord>,
    cells: readonly (readonly [TCoord, TCell])[],
  ): Board<TCell, TCoord> {
    const board = new Board<TCell, TCoord>(shape, geometry);
    for (const [coord, cell] of cells) {
      board.place(coord, cell);
    }
    return board;
  }

  static aCell(kind: CellKind): CellValue {
    switch (kind) {
      case 'color':
        return 'red';
      case 'piece-id':
        return 7;
      case 'color-stack':
        return new TestColorStack(['red', 'blue']);
      case 'tile':
        return new TestTile(2048);
    }
  }

  static aTile(value: number): TestTile {
    return new TestTile(value);
  }

  static aReplacementTile(): TestTile {
    return new TestTile(2);
  }

  static hexCoord(q: number, r: number): HexCoord {
    return new HexCoord(q, r);
  }

  static cubeCoord(x: number, y: number, z: number): TestCubeCoord {
    return new TestCubeCoord(x, y, z);
  }

  static hexGeometry(): HexGeometry {
    return hexGeometry;
  }

  static cubeOrigin(): TestCubeCoord {
    return cubeGeometry.origin;
  }
}
