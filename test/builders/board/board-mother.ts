import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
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
 * (radius 2).
 *
 * Exception to the standard, kept on purpose: `aHexBoard`/`aFreeFormBoard`
 * and `aCubeBoard` are separate assemblers because `Board<TCell, HexCoord>`
 * and `Board<TCell, TestCubeCoord>` have different coordinate type
 * parameters and a single `build` would require type casts.
 */
export class BoardMother {
  static aHexBoard<TCell extends NonNullable<unknown>>(
    overrides: HexBoardOverrides<TCell> = {},
  ): Board<TCell, HexCoord> {
    const shape = BoardShape.ofRadius(
      hexGeometry,
      overrides.radius ?? DEFAULT_HEX_RADIUS,
    );
    const board = new Board<TCell, HexCoord>(shape, hexGeometry);
    for (const [q, r, cell] of overrides.cells ?? []) {
      board.place(new HexCoord(q, r), cell);
    }
    return board;
  }

  static aFreeFormBoard<TCell extends NonNullable<unknown>>(
    overrides: FreeFormBoardOverrides<TCell>,
  ): Board<TCell, HexCoord> {
    const shape = BoardShape.of(
      overrides.coords.map(([q, r]) => new HexCoord(q, r)),
    );
    const board = new Board<TCell, HexCoord>(shape, hexGeometry);
    for (const [q, r, cell] of overrides.cells ?? []) {
      board.place(new HexCoord(q, r), cell);
    }
    return board;
  }

  static aCubeBoard<TCell extends NonNullable<unknown>>(
    overrides: CubeBoardOverrides<TCell> = {},
  ): Board<TCell, TestCubeCoord> {
    const shape = BoardShape.ofRadius(
      cubeGeometry,
      overrides.radius ?? DEFAULT_CUBE_RADIUS,
    );
    const board = new Board<TCell, TestCubeCoord>(shape, cubeGeometry);
    for (const [x, y, z, cell] of overrides.cells ?? []) {
      board.place(new TestCubeCoord(x, y, z), cell);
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
