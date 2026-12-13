import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  ARCILLA_COLORS,
  arcillaTileAt,
  type TileSymbol,
} from '@frameworks/ui/theme/arcilla-theme';
import {
  appendRoundedPolygon,
  appendSymbolPath,
  buildOrderedPolygonLayers,
  buildPolygonLayers,
  expandPolygonPrimitives,
  offsetPolygon,
  polygonCentroid,
  scalePolygon,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import { Skia } from '@shopify/react-native-skia';
import { SquareCoord, SquareProjection } from '@test/builders/square-geometry';

describe('SkiaPolygonCanvas Arcilla bevel and polygon helpers', () => {
  it('should_scale_and_offset_polygons_around_centroid_when_geometry_is_square', () => {
    // Arrange
    const projection = new SquareProjection({ x: 50, y: 60 }, 20);
    const square = projection.cornersOf(new SquareCoord(0, 0));

    // Act
    const centroid = polygonCentroid(square);
    const inset = scalePolygon(square, 0.5, centroid);
    const shifted = offsetPolygon(inset, 0, 3);

    // Assert
    expect(centroid).toEqual({ x: 50, y: 60 });
    expect(inset[0]).toEqual({ x: 45, y: 55 });
    expect(shifted[0]).toEqual({ x: 45, y: 58 });
  });

  it('should_preserve_inset_vertices_when_scaling_and_shifting_in_one_pass', () => {
    const corners = new HexBoardProjection({ x: 13, y: 28 }, 17).cornersOf(
      HexCoord.ORIGIN,
    );
    const center = polygonCentroid(corners);
    const expected = offsetPolygon(
      scalePolygon(corners, 0.825, center),
      0,
      0.765,
    );

    expect(scalePolygon(corners, 0.825, center, 0.765)).toEqual(expected);
  });

  it('should_emit_quad_curves_when_rounding_any_polygon_corners', () => {
    // Arrange
    const hex = new HexBoardProjection({ x: 0, y: 0 }, 20).cornersOf(
      HexCoord.ORIGIN,
    );
    const builder = Skia.PathBuilder.Make();
    const quadTo = jest.spyOn(builder, 'quadTo');
    const lineTo = jest.spyOn(builder, 'lineTo');
    const close = jest.spyOn(builder, 'close');

    // Act
    appendRoundedPolygon(builder, hex, 0.1);

    // Assert
    expect(quadTo).toHaveBeenCalledTimes(6);
    expect(lineTo).toHaveBeenCalledTimes(6);
    expect(close).toHaveBeenCalledTimes(1);
    quadTo.mockRestore();
    lineTo.mockRestore();
    close.mockRestore();
  });

  it('should_expand_recess_and_beveled_tile_primitives_preserving_ordered_batching', () => {
    // Arrange
    const corners = new HexBoardProjection({ x: 40, y: 40 }, 20).cornersOf(
      HexCoord.ORIGIN,
    );
    const swatch = arcillaTileAt(0);

    // Act
    const recessPrimitives = expandPolygonPrimitives({
      kind: 'recess',
      corners,
      color: ARCILLA_COLORS.cellInsetMiddle,
    });
    const tilePrimitives = expandPolygonPrimitives({
      kind: 'tile',
      corners,
      color: swatch.face,
      highlightColor: swatch.highlight,
      sideColor: swatch.side,
      markColor: swatch.mark,
      symbol: swatch.symbol,
    });
    const flatLayers = buildPolygonLayers([
      { kind: 'recess', corners, color: ARCILLA_COLORS.cellInsetMiddle },
    ]);
    const orderedLayers = buildOrderedPolygonLayers([
      {
        kind: 'tile',
        corners,
        color: swatch.face,
        highlightColor: swatch.highlight,
        sideColor: swatch.side,
        markColor: swatch.mark,
        symbol: swatch.symbol,
      },
    ]);

    // Assert
    expect(recessPrimitives.map((p) => p.color)).toEqual([
      ARCILLA_COLORS.cellEdge,
      ARCILLA_COLORS.cellRim,
      ARCILLA_COLORS.cellInsetUpper,
      ARCILLA_COLORS.cellInsetMiddle,
    ]);
    expect(tilePrimitives.map((p) => p.color)).toEqual([
      swatch.side,
      swatch.highlight,
      swatch.face,
      swatch.highlight,
      swatch.mark,
    ]);
    expect(flatLayers).toHaveLength(4);
    expect(orderedLayers.map((l) => l.color)).toEqual([
      swatch.side,
      swatch.highlight,
      swatch.face,
      swatch.highlight,
      swatch.mark,
    ]);
  });

  it('should_keep_separate_paths_when_an_ordered_color_returns', () => {
    // Arrange
    const corners = new SquareProjection({ x: 20, y: 20 }, 16).cornersOf(
      new SquareCoord(0, 0),
    );
    const colors = ['red', 'red', 'blue', 'red'];
    const make = jest.spyOn(Skia.PathBuilder, 'Make');
    try {
      // Act
      const layers = buildOrderedPolygonLayers(
        colors.map((color) => ({ corners, color })),
      );

      // Assert
      expect(layers.map((layer) => layer.color)).toEqual([
        'red',
        'blue',
        'red',
      ]);
      expect(new Set(layers.map((layer) => layer.path)).size).toBe(3);
      expect(make).toHaveBeenCalledTimes(1);
    } finally {
      make.mockRestore();
    }
  });

  it.each<TileSymbol>([
    'spark',
    'leaf',
    'crescent',
    'diamond',
    'ring',
    'chevron',
    'cross',
    'dot',
  ])(
    'should_draw_embossed_symbol_%s_inside_any_polygon_without_throwing',
    (symbol) => {
      // Arrange
      const square = new SquareProjection({ x: 20, y: 20 }, 16).cornersOf(
        new SquareCoord(0, 0),
      );
      const builder = Skia.PathBuilder.Make();

      // Act
      const draw = () => appendSymbolPath(builder, square, symbol);

      // Assert
      expect(draw).not.toThrow();
    },
  );

  it('should_emit_edge_border_before_highlight_and_face_when_tile_has_edgeColor', () => {
    // Arrange
    const square = new SquareProjection({ x: 20, y: 20 }, 16).cornersOf(
      new SquareCoord(0, 0),
    );
    const swatch = arcillaTileAt(0);

    // Act
    const primitives = expandPolygonPrimitives({
      kind: 'tile',
      corners: square,
      color: swatch.face,
      highlightColor: swatch.highlight,
      sideColor: swatch.side,
      edgeColor: ARCILLA_COLORS.goldStar,
    });

    // Assert
    expect(primitives.map((p) => p.color)).toEqual([
      swatch.side,
      ARCILLA_COLORS.goldStar,
      swatch.highlight,
      swatch.face,
    ]);
  });
});
