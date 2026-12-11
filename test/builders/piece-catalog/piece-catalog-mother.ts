import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import {
  loadHexPieceCatalog,
  parseHexCell,
} from '@domain/engine/hex/hex-piece-catalog';
import { Piece } from '@domain/engine/pieces/piece';
import { PieceCatalog } from '@domain/engine/pieces/piece-catalog';
import { PieceShape } from '@domain/engine/pieces/piece-shape';

export type ShapeCell = readonly [number, number];

export interface ShapeSpec {
  readonly id: string;
  readonly cells: readonly ShapeCell[];
}

export interface PieceCatalogOverrides {
  readonly shapes?: readonly ShapeSpec[];
  readonly maxCells?: number;
}

export const DEFAULT_MAX_CELLS = 5;
export const DEFAULT_SHAPES: readonly ShapeSpec[] = [
  { id: 'p1', cells: [[0, 0]] },
];

const geometry = new HexGeometry();

/**
 * Object Mother (test data): `PieceCatalog<HexCoord>` and `Piece<HexCoord>`
 * assemblies from primitive `[q, r]` cell definitions, raw JSON objects or
 * the bundled hexagonal catalog.
 *
 * Exception to the standard, kept on purpose: `fromRawData` and
 * `aBundledHexCatalog` are separate assemblers alongside `aCatalog`, because
 * they exercise `PieceCatalog.fromData` and `loadHexPieceCatalog` directly.
 */
export class PieceCatalogMother {
  static aCatalog(
    overrides: PieceCatalogOverrides = {},
  ): PieceCatalog<HexCoord> {
    const specs = overrides.shapes ?? DEFAULT_SHAPES;
    const maxCells = overrides.maxCells ?? DEFAULT_MAX_CELLS;
    const shapes = specs.map((spec) =>
      PieceShape.of(
        spec.id,
        spec.cells.map(([q, r]) => new HexCoord(q, r)),
        geometry,
      ),
    );
    return PieceCatalog.of(shapes, maxCells);
  }

  static fromRawData(
    data: unknown,
    maxCells: number = DEFAULT_MAX_CELLS,
  ): PieceCatalog<HexCoord> {
    return PieceCatalog.fromData(data, geometry, parseHexCell, maxCells);
  }

  static aBundledHexCatalog(): PieceCatalog<HexCoord> {
    return loadHexPieceCatalog(geometry);
  }

  static aPiece(
    catalog: PieceCatalog<HexCoord>,
    shapeId: string,
    rotation = 0,
  ): Piece<HexCoord> {
    return Piece.of(catalog.get(shapeId), rotation);
  }

  /** Turns `cells` by `steps` and shifts so `cells[centreIndex]` sits at `[0, 0]`. */
  static turnedAndCentredCells(
    cells: readonly ShapeCell[],
    steps: number,
    centreIndex: number,
  ): readonly ShapeCell[] {
    const turned = cells.map(([q, r]) =>
      geometry.rotate(new HexCoord(q, r), steps),
    );
    const pivot = turned[centreIndex] ?? HexCoord.ORIGIN;
    return turned.map((cell) => {
      const moved = geometry.translate(cell, pivot, HexCoord.ORIGIN);
      return [moved.q, moved.r] as const;
    });
  }

  static geometry(): HexGeometry {
    return geometry;
  }

  static aCoord(q: number, r: number): HexCoord {
    return new HexCoord(q, r);
  }
}
