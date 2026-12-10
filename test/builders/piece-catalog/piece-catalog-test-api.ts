import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { Piece } from '@domain/engine/pieces/piece';
import type { PieceCatalog } from '@domain/engine/pieces/piece-catalog';
import type { PieceShape } from '@domain/engine/pieces/piece-shape';

import {
  PieceCatalogMother,
  type ShapeCell,
  type ShapeSpec,
} from './piece-catalog-mother';

type SourceKind = 'shapes' | 'raw-data' | 'bundled';
type ErrorType = abstract new (...args: never[]) => Error;
type PendingShapeSpec =
  | {
      readonly kind: 'cells';
      readonly id: string;
      readonly cells: readonly ShapeCell[];
    }
  | {
      readonly kind: 'turned-and-centred';
      readonly id: string;
      readonly cells: readonly ShapeCell[];
      readonly steps: number;
      readonly centreIndex: number;
    };

/**
 * Testing API: `PieceCatalog`, `PieceShape` and `Piece` behaviour. `given`
 * records shape specs, raw catalog data or bundled loading in primitives;
 * `when` builds the catalog and runs lookups or piece rotations; `then` checks
 * catalog contents, shape counts, piece cells or validation errors.
 */
export class PieceCatalogTestAPI {
  private sourceKind: SourceKind = 'shapes';
  private readonly shapeSpecs: PendingShapeSpec[] = [];
  private maxCells: number | undefined;
  private rawData: unknown = null;

  private catalog: PieceCatalog<HexCoord> | null = null;
  private foundShape: PieceShape<HexCoord> | null = null;
  private sizeCounts: readonly number[] = [];
  private originalPiece: Piece<HexCoord> | null = null;
  private activePiece: Piece<HexCoord> | null = null;
  private pieceCells: readonly HexCoord[] = [];
  private failure: unknown = null;

  // GIVEN
  givenAShape(id: string, cells: readonly ShapeCell[]): this {
    this.sourceKind = 'shapes';
    this.shapeSpecs.push({ kind: 'cells', id, cells });
    return this;
  }

  /** Registers `id` as `cells` turned by `steps` and centred on `centreIndex`. */
  givenATurnedAndCentredShape(
    id: string,
    cells: readonly ShapeCell[],
    steps: number,
    centreIndex: number,
  ): this {
    this.sourceKind = 'shapes';
    this.shapeSpecs.push({
      kind: 'turned-and-centred',
      id,
      cells,
      steps,
      centreIndex,
    });
    return this;
  }

  givenMaxCells(maxCells: number): this {
    this.maxCells = maxCells;
    return this;
  }

  givenRawCatalogData(data: unknown): this {
    this.sourceKind = 'raw-data';
    this.rawData = data;
    return this;
  }

  givenTheBundledHexCatalog(): this {
    this.sourceKind = 'bundled';
    return this;
  }

  // WHEN
  whenBuildingTheCatalog(): this {
    this.attempt(() => {
      this.catalog = this.buildCatalog();
    });
    return this;
  }

  whenLookingUp(id: string): this {
    const catalog = this.readyCatalog();
    this.attempt(() => {
      this.foundShape = catalog.get(id);
    });
    return this;
  }

  whenCountingShapesOfSizes(...sizes: readonly number[]): this {
    const catalog = this.readyCatalog();
    this.sizeCounts = sizes.map(
      (size) => catalog.shapes.filter((shape) => shape.size === size).length,
    );
    return this;
  }

  whenRotatingPiece(id: string, steps: number): this {
    const catalog = this.readyCatalog();
    const piece = PieceCatalogMother.aPiece(catalog, id);
    this.originalPiece = piece;
    this.activePiece = piece.rotate(steps);
    this.pieceCells = this.activePiece.cells();
    return this;
  }

  whenRotatingFullTurn(id: string): this {
    return this.whenRotatingPiece(
      id,
      PieceCatalogMother.geometry().rotationSteps,
    );
  }

  whenPlacingPieceAt(id: string, q: number, r: number, rotation = 0): this {
    const catalog = this.readyCatalog();
    const piece = PieceCatalogMother.aPiece(catalog, id, rotation);
    this.originalPiece = piece;
    this.activePiece = piece;
    this.pieceCells = piece.cellsAt(PieceCatalogMother.aCoord(q, r));
    return this;
  }

  // THEN
  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  thenCatalogContains(...ids: readonly string[]): this {
    const catalog = this.activeCatalog();
    ids.forEach((id) => expect(catalog.has(id)).toBe(true));
    return this;
  }

  thenTheFoundShapeIs(id: string): this {
    expect(this.foundShape?.id).toBe(id);
    return this;
  }

  thenTotalShapeCountIs(expected: number): this {
    expect(this.activeCatalog().shapes).toHaveLength(expected);
    return this;
  }

  thenShapeCountsAre(expected: readonly number[]): this {
    expect(this.sizeCounts).toEqual(expected);
    return this;
  }

  thenPieceCellsAre(expected: readonly ShapeCell[]): this {
    expect(sortedKeys(this.pieceCells)).toEqual(
      expected.map(([q, r]) => `${q},${r}`).sort(),
    );
    return this;
  }

  thenPieceRotationIs(expected: number): this {
    expect(this.activePiece?.rotation).toBe(expected);
    return this;
  }

  thenPieceCellsMatchShape(id: string): this {
    const shape = this.activeCatalog().get(id);
    expect(sortedKeys(this.pieceCells)).toEqual(sortedKeys(shape.cells));
    return this;
  }

  thenOriginalPieceWasNotMutated(id: string): this {
    const shape = this.activeCatalog().get(id);
    expect(this.originalPiece?.rotation).toBe(0);
    expect(sortedKeys(this.originalPiece?.cells() ?? [])).toEqual(
      sortedKeys(shape.cells),
    );
    return this;
  }

  // Helpers
  private buildCatalog(): PieceCatalog<HexCoord> {
    if (this.sourceKind === 'bundled') {
      return PieceCatalogMother.aBundledHexCatalog();
    }
    if (this.sourceKind === 'raw-data') {
      return PieceCatalogMother.fromRawData(this.rawData, this.maxCells);
    }
    const shapes: ShapeSpec[] = this.shapeSpecs.map((spec) =>
      spec.kind === 'turned-and-centred'
        ? {
            id: spec.id,
            cells: PieceCatalogMother.turnedAndCentredCells(
              spec.cells,
              spec.steps,
              spec.centreIndex,
            ),
          }
        : { id: spec.id, cells: spec.cells },
    );
    return PieceCatalogMother.aCatalog({
      shapes: shapes.length > 0 ? shapes : undefined,
      maxCells: this.maxCells,
    });
  }

  private readyCatalog(): PieceCatalog<HexCoord> {
    if (this.catalog !== null) return this.catalog;
    this.catalog = this.buildCatalog();
    return this.catalog;
  }

  private activeCatalog(): PieceCatalog<HexCoord> {
    if (this.catalog === null) {
      throw new Error('PieceCatalogTestAPI: no catalog was built');
    }
    return this.catalog;
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error) {
      this.failure = error;
    }
  }
}

function sortedKeys(cells: readonly HexCoord[]): string[] {
  return cells.map((cell) => cell.key()).sort();
}
