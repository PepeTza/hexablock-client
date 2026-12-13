import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import type { SkiaPolygonCell } from '@frameworks/ui/components/SkiaPolygonCanvas';
import {
  ARCILLA_COLORS,
  arcillaTileAt,
} from '@frameworks/ui/theme/arcilla-theme';

/** The colour of a recess when the test does not name one. */
export const RECESS_COLOR = ARCILLA_COLORS.cellInsetMiddle;

/** The swatch every tile of these tests is painted with. */
export const TILE_SWATCH = arcillaTileAt(0);

/** The edge colour of a tile that has a border. */
export const EDGE_COLOR = ARCILLA_COLORS.goldStar;

/**
 * Object Mother (test data): a polygon cell the Skia canvas draws, in its
 * three kinds (flat, recess, tile). Every actor is static and goes through
 * `build`, which refuses a cell with no colour.
 */
export class PolygonCellMother {
  static aFlatCell(
    corners: readonly BoardPoint[],
    color: string,
  ): SkiaPolygonCell {
    return PolygonCellMother.build({ corners, color });
  }

  static aRecess(corners: readonly BoardPoint[]): SkiaPolygonCell {
    return PolygonCellMother.build({
      corners,
      color: RECESS_COLOR,
      kind: 'recess',
    });
  }

  static aTile(corners: readonly BoardPoint[]): SkiaPolygonCell {
    return PolygonCellMother.build({
      corners,
      color: TILE_SWATCH.face,
      kind: 'tile',
      highlightColor: TILE_SWATCH.highlight,
      sideColor: TILE_SWATCH.side,
    });
  }

  static aTileWithAMark(corners: readonly BoardPoint[]): SkiaPolygonCell {
    return PolygonCellMother.build({
      ...PolygonCellMother.aTile(corners),
      markColor: TILE_SWATCH.mark,
      symbol: TILE_SWATCH.symbol,
    });
  }

  static aTileWithNoSideDepth(corners: readonly BoardPoint[]): SkiaPolygonCell {
    return PolygonCellMother.build({
      ...PolygonCellMother.aTile(corners),
      sideDepth: 0,
    });
  }

  static aTileWithASymbolButNoMark(
    corners: readonly BoardPoint[],
  ): SkiaPolygonCell {
    return PolygonCellMother.build({
      ...PolygonCellMother.aTile(corners),
      symbol: TILE_SWATCH.symbol,
    });
  }

  static aTileWithAnEdge(corners: readonly BoardPoint[]): SkiaPolygonCell {
    return PolygonCellMother.build({
      ...PolygonCellMother.aTile(corners),
      edgeColor: EDGE_COLOR,
    });
  }

  private static build(cell: SkiaPolygonCell): SkiaPolygonCell {
    if (cell.color === '') {
      throw new Error('PolygonCellMother: refused a cell with no colour');
    }
    return cell;
  }
}
