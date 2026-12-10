import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { HexGeometry } from '@domain/engine/hex/hex-geometry';

import {
  type HexAxisName,
  type HexDirectionName,
  HexGeometryMother,
} from './hex-geometry-mother';

type CellPair = readonly [number, number];
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: hexagonal grid geometry (`HexGeometry`, `HexCoord`,
 * `Direction` and `Axis`). `given` records coordinates and bounds in
 * primitives; `when` runs geometry or coordinate operations through
 * `HexGeometryMother`; `then` checks the resulting cells, invariants or
 * compile-time/runtime rejections.
 */
export class HexGeometryTestAPI {
  private geometry: HexGeometry | null = null;
  private cellPair: CellPair = [0, 0];
  private secondPair: CellPair = [0, 0];
  private insideRadius = 4;

  private resultCoord: HexCoord | null = null;
  private inspectedDirections: readonly string[] = [];
  private inspectedAxes: readonly string[] = [];
  private inspectedOrigin: HexCoord | null = null;
  private inspectedRotationSteps: number | null = null;
  private roundTripCoord: HexCoord | null = null;
  private alternativeCoord: HexCoord | null = null;
  private resultList: readonly HexCoord[] = [];
  private createdCoord: HexCoord | null = null;
  private areEqual: boolean | null = null;
  private failure: unknown = null;
  private foreignTypeError: unknown = null;
  private primitiveTypeError: unknown = null;
  private validCoordKey: string | null = null;
  private foreignEqualsFnType: string | null = null;

  // GIVEN
  givenCell(q: number, r: number): this {
    this.cellPair = [q, r];
    return this;
  }

  givenCoords(first: CellPair, second: CellPair): this {
    this.cellPair = first;
    this.secondPair = second;
    return this;
  }

  givenInsideRadius(radius: number): this {
    this.insideRadius = radius;
    return this;
  }

  // WHEN
  whenInspectingTheGeometry(): this {
    const geometry = this.readyGeometry();
    this.inspectedDirections = geometry.directions.map(String);
    this.inspectedAxes = geometry.axes.map(String);
    this.inspectedOrigin = geometry.origin;
    this.inspectedRotationSteps = geometry.rotationSteps;
    return this;
  }

  whenMovingOneStep(direction: HexDirectionName): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.resultCoord = geometry.neighbour(
      cell,
      HexGeometryMother.aDirection(direction),
    );
    return this;
  }

  whenMovingInForeignDirection(name: string): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.attempt(() => {
      this.resultCoord = geometry.neighbour(
        cell,
        HexGeometryMother.aForeignDirection(name),
      );
    });
    return this;
  }

  whenPassingDirectionWhereAxisIsExpected(): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const direction = HexGeometryMother.aDirection('EAST');
    this.attempt(() => {
      // @ts-expect-error a Direction is not an Axis
      this.resultList = geometry.line(cell, direction, (c) => c.equals(cell));
    });
    return this;
  }

  whenPassingAxisWhereDirectionIsExpected(): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const axis = HexGeometryMother.anAxis('R');
    this.attempt(() => {
      // @ts-expect-error an Axis is not a Direction
      this.resultCoord = geometry.neighbour(cell, axis);
    });
    return this;
  }

  whenQueryingNeighbours(): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.resultList = geometry.neighbours(cell);
    return this;
  }

  whenQueryingLineAlong(axis: HexAxisName): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const limit = this.insideRadius;
    this.resultList = geometry.line(
      cell,
      HexGeometryMother.anAxis(axis),
      (candidate) => cubeDistance(candidate) <= limit,
    );
    return this;
  }

  whenQueryingLineAlongForeignAxis(name: string): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.attempt(() => {
      this.resultList = geometry.line(
        cell,
        HexGeometryMother.aForeignAxis(name),
        () => true,
      );
    });
    return this;
  }

  whenQueryingRing(radius: number): this {
    const geometry = this.readyGeometry();
    const centre = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.attempt(() => {
      this.resultList = geometry.ring(centre, radius);
    });
    return this;
  }

  whenRotatingDirectionFromOrigin(
    direction: HexDirectionName,
    steps: number,
  ): this {
    const geometry = this.readyGeometry();
    const start = geometry.neighbour(
      geometry.origin,
      HexGeometryMother.aDirection(direction),
    );
    this.resultCoord = geometry.rotate(start, steps);
    return this;
  }

  whenRotating(steps: number, centre?: CellPair): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const pivot =
      centre === undefined
        ? undefined
        : HexGeometryMother.aCoord(centre[0], centre[1]);
    this.attempt(() => {
      this.resultCoord = geometry.rotate(cell, steps, pivot);
    });
    return this;
  }

  whenRotatingAndReversing(steps: number, equivalentSteps: number): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const rotated = geometry.rotate(cell, steps);
    this.resultCoord = rotated;
    this.roundTripCoord = geometry.rotate(rotated, -steps);
    this.alternativeCoord = geometry.rotate(cell, equivalentSteps);
    return this;
  }

  whenTranslating(from: CellPair, to: CellPair): this {
    const geometry = this.readyGeometry();
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    this.resultCoord = geometry.translate(
      cell,
      HexGeometryMother.aCoord(from[0], from[1]),
      HexGeometryMother.aCoord(to[0], to[1]),
    );
    return this;
  }

  whenCreatingCoord(q: number, r: number): this {
    this.attempt(() => {
      this.createdCoord = HexGeometryMother.aCoord(q, r);
    });
    return this;
  }

  whenComparingCoords(): this {
    const first = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    const second = HexGeometryMother.aCoord(
      this.secondPair[0],
      this.secondPair[1],
    );
    this.createdCoord = first;
    this.alternativeCoord = second;
    this.areEqual = first.equals(second);
    return this;
  }

  whenComparingHexCoordWithForeignICoord(): this {
    const hex = HexGeometryMother.aCoord(2, -1);
    const otherCoord: ICoord = { key: () => '2,-1' };
    const compareWithForeignCoord = (): boolean =>
      // @ts-expect-error equals only accepts HexCoord, not any ICoord
      hex.equals(otherCoord);
    this.foreignEqualsFnType = typeof compareWithForeignCoord;
    return this;
  }

  whenPassingValuesWithoutKeyAsICoord(): this {
    class CoordWithoutKey {
      toString(): string {
        return '0,0';
      }
    }
    const acceptCoord = (coord: ICoord): string => coord.key();
    const invalid = new CoordWithoutKey();
    const valid = HexGeometryMother.aCoord(2, -1);
    try {
      // @ts-expect-error an object with only toString() does not implement ICoord
      acceptCoord(invalid);
    } catch (error) {
      this.foreignTypeError = error;
    }
    try {
      // @ts-expect-error a primitive number does not implement ICoord
      acceptCoord(42);
    } catch (error) {
      this.primitiveTypeError = error;
    }
    this.validCoordKey = acceptCoord(valid);
    return this;
  }

  // THEN
  thenDirectionsAre(expected: readonly string[]): this {
    expect(this.inspectedDirections).toEqual(expected);
    return this;
  }

  thenAxesAre(expected: readonly string[]): this {
    expect(this.inspectedAxes).toEqual(expected);
    return this;
  }

  thenOriginIs(q: number, r: number): this {
    expect(this.inspectedOrigin?.equals(HexGeometryMother.aCoord(q, r))).toBe(
      true,
    );
    return this;
  }

  thenRotationStepsAre(expected: number): this {
    expect(this.inspectedRotationSteps).toBe(expected);
    return this;
  }

  thenResultCoordIs(expectedKey: string): this {
    expect(this.resultCoord?.toString()).toBe(expectedKey);
    return this;
  }

  thenResultMatchesDirectionFromOrigin(direction: HexDirectionName): this {
    const geometry = this.readyGeometry();
    const expected = geometry.neighbour(
      geometry.origin,
      HexGeometryMother.aDirection(direction),
    );
    expect(this.resultCoord).toEqual(expected);
    return this;
  }

  thenResultMatchesOriginalCell(): this {
    const expected = HexGeometryMother.aCoord(
      this.cellPair[0],
      this.cellPair[1],
    );
    expect(this.resultCoord).toEqual(expected);
    return this;
  }

  thenRoundTripMatchesOriginalCell(): this {
    const expected = HexGeometryMother.aCoord(
      this.cellPair[0],
      this.cellPair[1],
    );
    expect(this.roundTripCoord).toEqual(expected);
    return this;
  }

  thenResultMatchesEquivalentTurn(): this {
    expect(this.resultCoord).toEqual(this.alternativeCoord);
    return this;
  }

  thenResultListHasLength(expected: number): this {
    expect(this.resultList).toHaveLength(expected);
    return this;
  }

  thenResultListCellsAreDistinct(): this {
    expect(new Set(this.resultList.map(String)).size).toBe(
      this.resultList.length,
    );
    return this;
  }

  thenResultListExcludesSourceCell(): this {
    const cell = HexGeometryMother.aCoord(this.cellPair[0], this.cellPair[1]);
    expect(this.resultList.some((entry) => entry.equals(cell))).toBe(false);
    return this;
  }

  thenResultListIncludes(q: number, r: number): this {
    const target = HexGeometryMother.aCoord(q, r);
    expect(this.resultList.some((entry) => entry.equals(target))).toBe(true);
    return this;
  }

  thenResultListEndsAre(first: string, last: string): this {
    expect(this.resultList[0]?.toString()).toBe(first);
    expect(this.resultList.at(-1)?.toString()).toBe(last);
    return this;
  }

  thenResultListKeysAre(expected: readonly string[]): this {
    expect(this.resultList.map(String)).toEqual(expected);
    return this;
  }

  thenResultListIsEmpty(): this {
    expect(this.resultList).toEqual([]);
    return this;
  }

  thenEveryRingCellIsAtDistance(distance: number): this {
    expect(
      this.resultList.every((cell) => cubeDistance(cell) === distance),
    ).toBe(true);
    return this;
  }

  thenRingMatchesNeighboursOf(q: number, r: number): this {
    const neighbours = this.readyGeometry().neighbours(
      HexGeometryMother.aCoord(q, r),
    );
    expect(this.resultList.map(String)).toEqual(neighbours.map(String));
    return this;
  }

  thenCoordsAreEqual(): this {
    expect(this.areEqual).toBe(true);
    expect(this.createdCoord?.key()).toBe(this.alternativeCoord?.key());
    expect(this.createdCoord?.toString()).toBe(
      this.alternativeCoord?.toString(),
    );
    return this;
  }

  thenCoordsAreNotEqual(): this {
    expect(this.areEqual).toBe(false);
    return this;
  }

  thenDerivedSIs(expected: number): this {
    expect(this.createdCoord?.s).toBe(expected);
    return this;
  }

  thenNegativeZeroIsNormalised(): this {
    expect(Object.is(this.createdCoord?.q, 0)).toBe(true);
    expect(Object.is(this.createdCoord?.r, 0)).toBe(true);
    expect(Object.is(this.createdCoord?.s, 0)).toBe(true);
    return this;
  }

  /** Compile-time check enforced by `npm run typecheck`. */
  thenForeignEqualsIsRejectedAtCompileTime(): this {
    expect(this.foreignEqualsFnType).toBe('function');
    return this;
  }

  /** Compile-time checks enforced by `npm run typecheck`, plus runtime errors. */
  thenValuesWithoutKeyAreRejected(): this {
    expect(this.foreignTypeError).toBeInstanceOf(TypeError);
    expect(this.primitiveTypeError).toBeInstanceOf(TypeError);
    expect(this.validCoordKey).toBe('2,-1');
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  // Helpers
  private readyGeometry(): HexGeometry {
    if (this.geometry !== null) return this.geometry;
    this.geometry = HexGeometryMother.aGeometry();
    return this.geometry;
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error) {
      this.failure = error;
    }
  }
}

function cubeDistance(cell: HexCoord): number {
  return Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.s));
}
