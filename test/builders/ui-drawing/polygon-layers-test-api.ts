import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  buildOrderedPolygonLayers,
  buildPolygonLayers,
  expandPolygonPrimitives,
  type SkiaPolygonCell,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import { ARCILLA_COLORS } from '@frameworks/ui/theme/arcilla-theme';
import { commandsOf } from '@test/support/native-modules/react-native-skia';

import { countOf, straightOutline } from './path-commands';
import {
  EDGE_COLOR,
  PolygonCellMother,
  RECESS_COLOR,
  TILE_SWATCH,
} from './polygon-cell-mother';
import { PolygonMother, type PolygonShape, polygonOf } from './polygon-mother';

type CellKind =
  | 'flat'
  | 'recess'
  | 'marked-tile'
  | 'edged-tile'
  | 'tile-no-side-depth'
  | 'tile-symbol-no-mark';
type Layers = ReturnType<typeof buildPolygonLayers>;

interface CellSpec {
  readonly kind: CellKind;
  readonly shape: PolygonShape;
  readonly color: string;
}

/** The colour of a flat cell when the test does not name one. */
const A_COLOR = '#111111';

/**
 * Testing API: how logical cells become Skia primitives and layers
 * (`expandPolygonPrimitives`, `buildPolygonLayers`,
 * `buildOrderedPolygonLayers`). `given` records the cells as plain data
 * (kind, shape, colour); `when` builds them with the Mothers and expands
 * or batches them; `then` checks the colours, their order and the paths
 * read back from the Skia stand-in.
 */
export class PolygonLayersTestAPI {
  private readonly specs: CellSpec[] = [];
  private primitiveColors: readonly string[] | undefined;
  private layers: Layers | undefined;

  givenAFlatHexagon(): this {
    return this.add('flat', 'hexagon', A_COLOR);
  }

  givenARecess(): this {
    return this.add('recess', 'hexagon', RECESS_COLOR);
  }

  givenATileWithAMark(): this {
    return this.add('marked-tile', 'hexagon', TILE_SWATCH.face);
  }

  givenATileWithASideColorButNoSideDepth(): this {
    return this.add('tile-no-side-depth', 'hexagon', TILE_SWATCH.face);
  }

  givenATileWithASymbolButNoMarkColor(): this {
    return this.add('tile-symbol-no-mark', 'hexagon', TILE_SWATCH.face);
  }

  givenATileWithAnEdge(): this {
    return this.add('edged-tile', 'hexagon', TILE_SWATCH.face);
  }

  /** A flat square in the next column, side by side with the earlier ones. */
  givenAFlatSquareOfColor(color: string): this {
    return this.add('flat', 'square', color);
  }

  givenAFlatCellWithNoCorners(): this {
    return this.add('flat', 'none', A_COLOR);
  }

  givenAFlatCellWithTwoCorners(): this {
    return this.add('flat', 'segment', A_COLOR);
  }

  whenThePrimitivesAreExpanded(): this {
    const [cell] = this.cells();
    if (cell === undefined) {
      throw new Error('PolygonLayersTestAPI: call a given first');
    }
    this.primitiveColors = expandPolygonPrimitives(cell).map(
      ({ color }) => color,
    );
    return this;
  }

  whenFlatLayersAreBuilt(): this {
    this.layers = buildPolygonLayers(this.cells());
    return this;
  }

  whenOrderedLayersAreBuilt(): this {
    this.layers = buildOrderedPolygonLayers(this.cells());
    return this;
  }

  thenThereIsOnePrimitiveInTheCellColor(): this {
    expect(this.primitives()).toEqual([A_COLOR]);
    return this;
  }

  thenThePrimitivesAreEdgeRimTwoInsetsInOrder(): this {
    expect(this.primitives()).toEqual([
      ARCILLA_COLORS.cellEdge,
      ARCILLA_COLORS.cellRim,
      ARCILLA_COLORS.cellInsetUpper,
      RECESS_COLOR,
    ]);
    return this;
  }

  thenThePrimitivesAreSideHighlightFaceHighlightAndMark(): this {
    expect(this.primitives()).toEqual([
      TILE_SWATCH.side,
      TILE_SWATCH.highlight,
      TILE_SWATCH.face,
      TILE_SWATCH.highlight,
      TILE_SWATCH.mark,
    ]);
    return this;
  }

  thenThePrimitivesAreSideEdgeHighlightAndFace(): this {
    expect(this.primitives()).toEqual([
      TILE_SWATCH.side,
      EDGE_COLOR,
      TILE_SWATCH.highlight,
      TILE_SWATCH.face,
    ]);
    return this;
  }

  thenThePrimitivesAreHighlightAndFaceWithoutSide(): this {
    expect(this.primitives()).toEqual([
      TILE_SWATCH.highlight,
      TILE_SWATCH.face,
    ]);
    return this;
  }

  thenThePrimitivesAreSideHighlightAndFaceWithoutMark(): this {
    expect(this.primitives()).toEqual([
      TILE_SWATCH.side,
      TILE_SWATCH.highlight,
      TILE_SWATCH.face,
    ]);
    return this;
  }

  /** Two cells of one colour: one layer, both polygons in its path. */
  thenOneLayerHoldsEveryPolygonOfTheColor(): this {
    const layers = this.built();
    expect(layers).toHaveLength(1);
    const commands = commandsOf(layers[0]?.path ?? {});
    expect(countOf(commands, 'moveTo')).toBe(this.specs.length);
    return this;
  }

  /** The highlight is used twice, but both uses share one layer. */
  thenEqualColorsShareOneLayer(): this {
    expect(this.built().map(({ color }) => color)).toEqual([
      TILE_SWATCH.side,
      TILE_SWATCH.highlight,
      TILE_SWATCH.face,
      TILE_SWATCH.mark,
    ]);
    return this;
  }

  /** One layer, one polygon: the cells with fewer than three corners go. */
  thenOnlyTheValidPolygonIsDrawn(): this {
    const layers = this.built();
    expect(layers).toHaveLength(1);
    const commands = commandsOf(layers[0]?.path ?? {});
    const column = this.specs.findIndex(({ shape }) => shape === 'square');
    expect(commands).toEqual(straightOutline(PolygonMother.aSquare(column)));
    return this;
  }

  /** Runs of one colour merge, but a colour that returns starts a new layer. */
  thenTheLayersKeepThePainterOrder(): this {
    const expectedColors = this.specs
      .map(({ color }) => color)
      .filter((color, index, all) => color !== all[index - 1]);
    const layers = this.built();
    expect(layers.map(({ color }) => color)).toEqual(expectedColors);
    const commands = layers.flatMap(({ path }) => commandsOf(path));
    const corners = PolygonMother.aSquare().length;
    expect(countOf(commands, 'moveTo')).toBe(this.specs.length);
    expect(countOf(commands, 'lineTo')).toBe(this.specs.length * (corners - 1));
    expect(countOf(commands, 'close')).toBe(this.specs.length);
    expect(commandsOf(layers[0]?.path ?? {}).slice(0, corners + 1)).toEqual(
      straightOutline(PolygonMother.aSquare(0)),
    );
    return this;
  }

  private add(kind: CellKind, shape: PolygonShape, color: string): this {
    this.specs.push({ kind, shape, color });
    return this;
  }

  private cells(): readonly SkiaPolygonCell[] {
    return this.specs.map(({ kind, shape, color }, column) =>
      this.cellOf(kind, polygonOf(shape, column), color),
    );
  }

  private cellOf(
    kind: CellKind,
    corners: readonly BoardPoint[],
    color: string,
  ): SkiaPolygonCell {
    if (kind === 'recess') return PolygonCellMother.aRecess(corners);
    if (kind === 'marked-tile')
      return PolygonCellMother.aTileWithAMark(corners);
    if (kind === 'tile-no-side-depth') {
      return PolygonCellMother.aTileWithNoSideDepth(corners);
    }
    if (kind === 'tile-symbol-no-mark') {
      return PolygonCellMother.aTileWithASymbolButNoMark(corners);
    }
    if (kind === 'edged-tile')
      return PolygonCellMother.aTileWithAnEdge(corners);
    return PolygonCellMother.aFlatCell(corners, color);
  }

  private primitives(): readonly string[] {
    if (this.primitiveColors === undefined) {
      throw new Error(
        'PolygonLayersTestAPI: call whenThePrimitivesAreExpanded()',
      );
    }
    return this.primitiveColors;
  }

  private built(): Layers {
    if (this.layers === undefined) {
      throw new Error('PolygonLayersTestAPI: call a whenXLayersAreBuilt()');
    }
    return this.layers;
  }
}
