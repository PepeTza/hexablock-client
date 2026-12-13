import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  buildOrderedPolygonLayers,
  offsetPolygon,
  polygonCentroid,
  scalePolygon,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import { Skia } from '@shopify/react-native-skia';
import { SquareCorners } from '@test/builders/ui-drawing/square-corners';
import { PolygonGeometryTestAPI } from '@test/builders/ui-drawing/polygon-geometry-test-api';
import { PolygonLayersTestAPI } from '@test/builders/ui-drawing/polygon-layers-test-api';
import {
  PolygonPathTestAPI,
  TILE_SYMBOLS,
} from '@test/builders/ui-drawing/polygon-path-test-api';

describe('SkiaPolygonCanvas optimized paths', () => {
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
  it('should_keep_separate_paths_when_an_ordered_color_returns', () => {
    // Arrange
    const corners = new SquareCorners(16).cornersAt({ x: 20, y: 20 });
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
});

describe('SkiaPolygonCanvas polygon geometry', () => {
  let api: PolygonGeometryTestAPI;

  beforeEach(() => {
    api = new PolygonGeometryTestAPI();
  });

  it('should_place_the_centroid_in_the_middle_when_the_polygon_is_a_square', () => {
    // Given
    api.givenASquare();

    // When
    api.whenTheCentroidIsFound();

    // Then
    api.thenTheCentroidIsTheMiddleOfTheSquare();
  });

  it('should_move_the_corners_toward_the_centroid_when_the_polygon_is_scaled_below_one', () => {
    // Given
    api.givenASquare();

    // When
    api.whenItIsScaledToHalf();

    // Then
    api.thenEveryCornerMovedTowardTheCentroid();
  });

  it('should_move_every_corner_by_the_same_amount_when_the_polygon_is_offset', () => {
    // Given
    api.givenASquare();

    // When
    api.whenItIsOffsetBy(0, 3);

    // Then
    api.thenEveryCornerMovedByTheSameAmount();
  });

  it('should_measure_the_distance_to_the_corners_when_the_polygon_is_regular', () => {
    // Given
    api.givenAHexagon();

    // When
    api.whenItsRadiusIsMeasured();

    // Then
    api.thenTheRadiusIsTheDistanceToTheCorners();
  });

  it('should_have_no_centroid_nor_radius_when_the_polygon_has_no_corners', () => {
    // Given
    api.givenNoCorners();

    // When
    api.whenTheCentroidAndRadiusAreFound();

    // Then
    api.thenThereIsNoCentroidNorRadius();
  });
});

describe('SkiaPolygonCanvas polygon paths', () => {
  let api: PolygonPathTestAPI;

  beforeEach(() => {
    api = new PolygonPathTestAPI();
  });

  it('should_round_every_corner_when_the_cutback_is_positive', () => {
    // Given
    api.givenAHexagon().givenASmallCutback();

    // When
    api.whenTheCornersAreRounded();

    // Then
    api.thenEveryCornerIsRounded();
  });

  it('should_close_the_path_on_the_first_corner_when_the_cutback_is_positive', () => {
    // Given
    api.givenAHexagon().givenASmallCutback();

    // When
    api.whenTheCornersAreRounded();

    // Then
    api.thenThePathComesBackToWhereItStarted();
  });

  it('should_draw_straight_edges_when_there_is_no_cutback', () => {
    // Given
    api.givenAHexagon().givenNoCutback();

    // When
    api.whenTheCornersAreRounded();

    // Then
    api.thenTheEdgesAreStraight();
  });

  it('should_draw_the_same_path_when_the_cutback_is_beyond_the_limit', () => {
    // Given
    api.givenAHexagon().givenACutbackBeyondTheLimit();

    // When
    api.whenTheCornersAreRounded();
    api.whenTheCornersAreRoundedAgainWithAnEvenLargerCutback();

    // Then
    api.thenTheLargerCutbackDrawsTheSamePath();
  });

  it('should_draw_nothing_when_the_polygon_has_fewer_than_three_corners', () => {
    // Given
    api.givenAPolygonOfFewerThanThreeCorners().givenASmallCutback();

    // When
    api.whenTheCornersAreRounded();

    // Then
    api.thenNothingIsDrawn();
  });

  it('should_draw_a_circle_when_the_symbol_is_a_dot', () => {
    // Given
    api.givenAHexagon().givenTheSymbol('dot');

    // When
    api.whenTheSymbolIsDrawn();

    // Then
    api.thenTheDotIsACircle();
  });

  it.each(TILE_SYMBOLS.filter((symbol) => symbol !== 'dot'))(
    'should_draw_closed_shapes_when_the_symbol_is_%s',
    (symbol) => {
      // Given
      api.givenAHexagon().givenTheSymbol(symbol);

      // When
      api.whenTheSymbolIsDrawn();

      // Then
      api.thenTheSymbolIsClosedShapes();
    },
  );

  it('should_draw_no_symbol_when_the_polygon_has_fewer_than_three_corners', () => {
    // Given
    api.givenAPolygonOfFewerThanThreeCorners().givenTheSymbol('cross');

    // When
    api.whenTheSymbolIsDrawn();

    // Then
    api.thenNothingIsDrawn();
  });

  it('should_draw_no_symbol_when_the_polygon_is_too_small', () => {
    // Given
    api.givenATinySquare().givenTheSymbol('cross');

    // When
    api.whenTheSymbolIsDrawn();

    // Then
    api.thenNothingIsDrawn();
  });
});

describe('SkiaPolygonCanvas primitives and layers', () => {
  let api: PolygonLayersTestAPI;

  beforeEach(() => {
    api = new PolygonLayersTestAPI();
  });

  it('should_expand_to_one_primitive_when_the_cell_is_flat', () => {
    // Given
    api.givenAFlatHexagon();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThereIsOnePrimitiveInTheCellColor();
  });

  it('should_list_edge_rim_and_insets_in_order_when_expanding_a_recess', () => {
    // Given
    api.givenARecess();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThePrimitivesAreEdgeRimTwoInsetsInOrder();
  });

  it('should_list_side_highlight_face_and_mark_in_order_when_expanding_a_tile_with_a_mark', () => {
    // Given
    api.givenATileWithAMark();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThePrimitivesAreSideHighlightFaceHighlightAndMark();
  });

  it('should_emit_the_edge_border_before_highlight_and_face_when_the_tile_has_an_edge_color', () => {
    // Given
    api.givenATileWithAnEdge();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThePrimitivesAreSideEdgeHighlightAndFace();
  });

  it('should_skip_the_side_when_the_tile_has_a_side_color_but_no_side_depth', () => {
    // Given
    api.givenATileWithASideColorButNoSideDepth();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThePrimitivesAreHighlightAndFaceWithoutSide();
  });

  it('should_skip_the_symbol_when_the_tile_has_a_symbol_but_no_mark_color', () => {
    // Given
    api.givenATileWithASymbolButNoMarkColor();

    // When
    api.whenThePrimitivesAreExpanded();

    // Then
    api.thenThePrimitivesAreSideHighlightAndFaceWithoutMark();
  });

  it('should_share_one_layer_when_two_cells_have_the_same_color', () => {
    // Given
    api.givenAFlatSquareOfColor('#111111').givenAFlatSquareOfColor('#111111');

    // When
    api.whenFlatLayersAreBuilt();

    // Then
    api.thenOneLayerHoldsEveryPolygonOfTheColor();
  });

  it('should_merge_equal_colors_into_one_layer_when_the_tile_uses_the_highlight_twice', () => {
    // Given
    api.givenATileWithAMark();

    // When
    api.whenFlatLayersAreBuilt();

    // Then
    api.thenEqualColorsShareOneLayer();
  });

  it('should_draw_only_valid_polygons_when_a_color_contains_short_paths', () => {
    // Given
    api
      .givenAFlatCellWithNoCorners()
      .givenAFlatCellWithTwoCorners()
      .givenAFlatSquareOfColor('#111111');

    // When
    api.whenFlatLayersAreBuilt();

    // Then
    api.thenOnlyTheValidPolygonIsDrawn();
  });

  it('should_preserve_painter_draw_order_when_batching_square_polygons', () => {
    // Given
    api
      .givenAFlatSquareOfColor('#111111')
      .givenAFlatSquareOfColor('#111111')
      .givenAFlatSquareOfColor('#222222')
      .givenAFlatSquareOfColor('#111111');

    // When
    api.whenOrderedLayersAreBuilt();

    // Then
    api.thenTheLayersKeepThePainterOrder();
  });
});
