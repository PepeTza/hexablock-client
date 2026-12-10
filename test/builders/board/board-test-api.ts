import type { Board } from '@domain/engine/board/board';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexAxis } from '@domain/engine/hex/hex-geometry';

import {
  BoardMother,
  type CubePlacement,
  type HexCellAt,
  type HexPlacement,
} from './board-mother';
import {
  type CellKind,
  type CellValue,
  CubeAxisZ,
  type TestCubeCoord,
} from './cube-geometry';

type BoardKind = 'hex-radius' | 'free-form' | 'cube';
type ErrorType = abstract new (...args: never[]) => Error;
type InitialHexSpec =
  | {
      readonly kind: 'value';
      readonly q: number;
      readonly r: number;
      readonly value: CellValue;
    }
  | {
      readonly kind: 'tile';
      readonly q: number;
      readonly r: number;
      readonly tileValue: number;
    };

/**
 * Testing API: generic `Board` and `BoardShape` behaviour across hexagonal
 * and 3D cube geometries. `given` records the board shape and initial cells in
 * primitives; `when` asks `BoardMother` to build the board and executes one
 * operation; `then` checks the resulting state, lines, neighbours or errors.
 */
export class BoardTestAPI {
  private kind: BoardKind = 'hex-radius';
  private radius: number | undefined;
  private freeFormCoords: readonly HexCellAt[] = [];
  private readonly initialHexSpecs: InitialHexSpec[] = [];
  private readonly initialCubeCells: CubePlacement<CellValue>[] = [];

  private builtInitialCells: readonly HexPlacement<CellValue>[] = [];
  private hexBoard: Board<CellValue, HexCoord> | null = null;
  private hexClone: Board<CellValue, HexCoord> | null = null;
  private cubeBoard: Board<CellValue, TestCubeCoord> | null = null;
  private cubeClone: Board<CellValue, TestCubeCoord> | null = null;

  private placedSample: CellValue | null = null;
  private clonedInitialCell: CellValue | undefined;
  private failure: unknown = null;
  private neighbourKeys: readonly string[] = [];
  private lineResults: readonly (readonly string[])[] = [];
  private rotatedCoords: readonly HexCoord[] = [];

  // GIVEN
  givenARadius(radius: number): this {
    this.kind = 'hex-radius';
    this.radius = radius;
    return this;
  }

  givenAFreeFormShape(...coords: readonly HexCellAt[]): this {
    this.kind = 'free-form';
    this.freeFormCoords = coords;
    return this;
  }

  givenACubeBoardOfRadius(radius: number): this {
    this.kind = 'cube';
    this.radius = radius;
    return this;
  }

  givenACellAt(q: number, r: number, value: CellValue): this {
    this.initialHexSpecs.push({ kind: 'value', q, r, value });
    return this;
  }

  givenATileAt(q: number, r: number, tileValue: number): this {
    this.initialHexSpecs.push({ kind: 'tile', q, r, tileValue });
    return this;
  }

  givenACubeCellAt(x: number, y: number, z: number, value: CellValue): this {
    this.initialCubeCells.push([x, y, z, value]);
    return this;
  }

  // WHEN
  whenCreatingTheBoard(): this {
    this.attempt(() => {
      this.buildCurrentBoard();
    });
    return this;
  }

  whenPlacingSampleCell(kind: CellKind, q: number, r: number): this {
    const sample = BoardMother.aCell(kind);
    this.placedSample = sample;
    const board = this.readyHexBoard();
    this.attempt(() => {
      board.place(BoardMother.hexCoord(q, r), sample);
    });
    return this;
  }

  whenPlacing(q: number, r: number, value: CellValue): this {
    const board = this.readyHexBoard();
    this.attempt(() => {
      board.place(BoardMother.hexCoord(q, r), value);
    });
    return this;
  }

  whenReading(q: number, r: number): this {
    const board = this.readyHexBoard();
    this.attempt(() => {
      board.cellAt(BoardMother.hexCoord(q, r));
    });
    return this;
  }

  whenRemoving(q: number, r: number): this {
    const board = this.readyHexBoard();
    this.attempt(() => {
      board.remove(BoardMother.hexCoord(q, r));
    });
    return this;
  }

  whenCloningAndModifying(removeAt: HexCellAt, placeAt: HexCellAt): this {
    const board = this.readyHexBoard();
    const copy = board.clone();
    this.clonedInitialCell = copy.cellAt(
      BoardMother.hexCoord(removeAt[0], removeAt[1]),
    );
    copy.remove(BoardMother.hexCoord(removeAt[0], removeAt[1]));
    copy.place(
      BoardMother.hexCoord(placeAt[0], placeAt[1]),
      BoardMother.aReplacementTile(),
    );
    this.hexClone = copy;
    return this;
  }

  whenCloningCubeAndRemoving(x: number, y: number, z: number): this {
    const board = this.readyCubeBoard();
    const copy = board.clone();
    copy.remove(BoardMother.cubeCoord(x, y, z));
    this.cubeClone = copy;
    return this;
  }

  whenQueryingNeighbours(q: number, r: number): this {
    const board = this.readyHexBoard();
    this.neighbourKeys = board
      .neighbours(BoardMother.hexCoord(q, r))
      .map((coord) => coord.key());
    return this;
  }

  whenQueryingLines(axis: 'Q' | 'R' | 'S'): this {
    const board = this.readyHexBoard();
    this.lineResults = board
      .lines(HexAxis[axis])
      .map((line) => line.map((coord) => coord.key()));
    return this;
  }

  whenQueryingCubeNeighbours(): this {
    const board = this.readyCubeBoard();
    this.neighbourKeys = board
      .neighbours(BoardMother.cubeOrigin())
      .map((coord) => coord.key());
    return this;
  }

  whenQueryingCubeLines(): this {
    const board = this.readyCubeBoard();
    this.lineResults = board
      .lines(CubeAxisZ)
      .map((line) => line.map((coord) => coord.key()));
    return this;
  }

  whenRotatingEveryShapeCell(steps: number): this {
    const board = this.readyHexBoard();
    const geometry = BoardMother.hexGeometry();
    this.rotatedCoords = board.shape.coords.map((coord) =>
      geometry.rotate(coord, steps),
    );
    return this;
  }

  whenRotatingCell(q: number, r: number, steps: number): this {
    this.readyHexBoard();
    const geometry = BoardMother.hexGeometry();
    this.rotatedCoords = [geometry.rotate(BoardMother.hexCoord(q, r), steps)];
    return this;
  }

  // THEN
  thenTheShapeSizeIs(expected: number): this {
    expect(this.shapeSize()).toBe(expected);
    return this;
  }

  thenTheBoardHasDistinctCells(expected: number): this {
    const coords = this.activeHexBoard().shape.coords;
    expect(new Set(coords.map((coord) => coord.key())).size).toBe(expected);
    return this;
  }

  thenItContainsHexCell(q: number, r: number): this {
    expect(this.activeHexBoard().contains(BoardMother.hexCoord(q, r))).toBe(
      true,
    );
    return this;
  }

  thenItDoesNotContainHexCell(q: number, r: number): this {
    expect(this.activeHexBoard().contains(BoardMother.hexCoord(q, r))).toBe(
      false,
    );
    return this;
  }

  thenItContainsCubeCell(x: number, y: number, z: number): this {
    expect(
      this.activeCubeBoard().contains(BoardMother.cubeCoord(x, y, z)),
    ).toBe(true);
    return this;
  }

  thenItDoesNotContainCubeCell(x: number, y: number, z: number): this {
    expect(
      this.activeCubeBoard().contains(BoardMother.cubeCoord(x, y, z)),
    ).toBe(false);
    return this;
  }

  thenThePlacedSampleIsStoredAt(q: number, r: number): this {
    const coord = BoardMother.hexCoord(q, r);
    expect(this.activeHexBoard().cellAt(coord)).toBe(this.placedSample);
    expect(this.activeHexBoard().isEmpty(coord)).toBe(false);
    return this;
  }

  thenEveryCellIsEmpty(): this {
    const board = this.activeHexBoard();
    expect(board.shape.coords.every((coord) => board.isEmpty(coord))).toBe(
      true,
    );
    return this;
  }

  thenTheCellIsEmpty(q: number, r: number): this {
    expect(
      this.activeHexBoard().cellAt(BoardMother.hexCoord(q, r)),
    ).toBeUndefined();
    return this;
  }

  thenTheHexCellIsEmpty(q: number, r: number): this {
    expect(this.activeHexBoard().isEmpty(BoardMother.hexCoord(q, r))).toBe(
      true,
    );
    return this;
  }

  thenTheCloneCellIsEmpty(q: number, r: number): this {
    expect(this.hexClone?.isEmpty(BoardMother.hexCoord(q, r))).toBe(true);
    return this;
  }

  thenTheCloneStartedWithTheOriginalCellAt(q: number, r: number): this {
    const initial = this.builtInitialCells.find(
      ([cq, cr]) => cq === q && cr === r,
    );
    expect(initial).toBeDefined();
    expect(this.clonedInitialCell).toBe(initial?.[2]);
    return this;
  }

  thenTheOriginalKeptItsInitialCellAt(q: number, r: number): this {
    const initial = this.builtInitialCells.find(
      ([cq, cr]) => cq === q && cr === r,
    );
    expect(initial).toBeDefined();
    expect(this.activeHexBoard().cellAt(BoardMother.hexCoord(q, r))).toBe(
      initial?.[2],
    );
    return this;
  }

  thenTheCubeOriginalStillHas(
    x: number,
    y: number,
    z: number,
    expected: CellValue,
  ): this {
    expect(this.activeCubeBoard().cellAt(BoardMother.cubeCoord(x, y, z))).toBe(
      expected,
    );
    return this;
  }

  thenTheCubeCloneCellIsEmpty(x: number, y: number, z: number): this {
    expect(this.cubeClone?.isEmpty(BoardMother.cubeCoord(x, y, z))).toBe(true);
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  thenNeighbourCountIs(expected: number): this {
    expect(this.neighbourKeys).toHaveLength(expected);
    return this;
  }

  thenSortedNeighboursAre(expected: readonly string[]): this {
    expect([...this.neighbourKeys].sort()).toEqual(expected);
    return this;
  }

  thenLineLengthsSortedAre(expected: readonly number[]): this {
    expect(
      this.lineResults.map((line) => line.length).sort((a, b) => a - b),
    ).toEqual(expected);
    return this;
  }

  thenLinesCoverDistinctCells(expected: number): this {
    expect(new Set(this.lineResults.flat()).size).toBe(expected);
    return this;
  }

  thenTheLinesAre(expected: readonly (readonly string[])[]): this {
    expect(this.lineResults).toEqual(expected);
    return this;
  }

  thenIncludesALineOfLength(expected: number): this {
    expect(this.lineResults.some((line) => line.length === expected)).toBe(
      true,
    );
    return this;
  }

  thenAllRotatedCellsStayInside(): this {
    const board = this.activeHexBoard();
    expect(this.rotatedCoords.every((coord) => board.contains(coord))).toBe(
      true,
    );
    return this;
  }

  thenNoRotatedCellStaysInside(): this {
    const board = this.activeHexBoard();
    expect(this.rotatedCoords.some((coord) => board.contains(coord))).toBe(
      false,
    );
    return this;
  }

  // Helpers
  private buildCurrentBoard(): void {
    this.builtInitialCells = this.initialHexSpecs.map((spec) =>
      spec.kind === 'tile'
        ? ([spec.q, spec.r, BoardMother.aTile(spec.tileValue)] as const)
        : ([spec.q, spec.r, spec.value] as const),
    );
    if (this.kind === 'hex-radius') {
      this.hexBoard = BoardMother.aHexBoard<CellValue>({
        radius: this.radius,
        cells: this.builtInitialCells,
      });
    } else if (this.kind === 'free-form') {
      this.hexBoard = BoardMother.aFreeFormBoard<CellValue>({
        coords: this.freeFormCoords,
        cells: this.builtInitialCells,
      });
    } else {
      this.cubeBoard = BoardMother.aCubeBoard<CellValue>({
        radius: this.radius,
        cells: this.initialCubeCells,
      });
    }
  }

  private readyHexBoard(): Board<CellValue, HexCoord> {
    if (this.hexBoard !== null) return this.hexBoard;
    this.buildCurrentBoard();
    return this.activeHexBoard();
  }

  private readyCubeBoard(): Board<CellValue, TestCubeCoord> {
    if (this.cubeBoard !== null) return this.cubeBoard;
    this.buildCurrentBoard();
    return this.activeCubeBoard();
  }

  private activeHexBoard(): Board<CellValue, HexCoord> {
    if (this.hexBoard === null) {
      throw new Error('BoardTestAPI: no hex board was built');
    }
    return this.hexBoard;
  }

  private activeCubeBoard(): Board<CellValue, TestCubeCoord> {
    if (this.cubeBoard === null) {
      throw new Error('BoardTestAPI: no cube board was built');
    }
    return this.cubeBoard;
  }

  private shapeSize(): number {
    if (this.cubeBoard !== null) return this.cubeBoard.shape.size;
    return this.activeHexBoard().shape.size;
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error) {
      this.failure = error;
    }
  }
}
