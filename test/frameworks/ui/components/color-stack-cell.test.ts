import {
  buildSortPlayAreaPolygons,
  chipColor,
  chipStackPolygons,
  chipTowerTopY,
  colorStackPolygons,
  STACK_CELL_COLOR,
} from '@frameworks/ui/components/ColorStackCell';
import {
  buildOrderedPolygonLayers,
  buildPolygonLayers,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import { BOARD_COLORS } from '@frameworks/ui/theme/board-colors';

import { Skia } from '@shopify/react-native-skia';
import { SquareCoord, SquareProjection } from '@test/builders/square-geometry';
import type { BoardPoint } from '@adapters/presentation/board/board-projection';

const projection = new SquareProjection({ x: 0, y: 0 }, 20);
const cornersAt = (point: BoardPoint, scale?: number) =>
  projection.cornersAt(point, scale);

describe('ColorStackCell polygons', () => {
  it('should_emit_empty_cell_only_when_chips_are_null', () => {
    // Arrange
    const point = { x: 40, y: 50 };

    // Act
    const cells = colorStackPolygons(point, 20, null, cornersAt);

    // Assert
    expect(cells).toEqual([
      { corners: cornersAt(point), color: BOARD_COLORS.emptyCell },
    ]);
  });

  it('should_emit_base_then_edge_and_face_bottom_to_top_when_stack_has_chips', () => {
    // Arrange
    const point = { x: 40, y: 50 };

    // Act
    const cells = colorStackPolygons(point, 20, [0, 1], cornersAt);

    // Assert
    // base cell first, then bottom chip edge -> face, then top chip edge -> face.
    expect(cells).toHaveLength(5);
    expect(cells[0]).toEqual({
      corners: cornersAt(point),
      color: STACK_CELL_COLOR,
    });
    expect(cells[1]?.color).not.toBe(chipColor(0));
    expect(cells[2]?.color).toBe(chipColor(0));
    expect(cells[2]?.corners).toEqual(cornersAt(point, 0.9));
    expect(cells[4]?.color).toBe(chipColor(1));
    expect(cells[4]?.corners[0]?.y).toBeLessThan(41);
  });

  it('should_order_bases_before_stacks_and_shift_by_bleed_when_building_play_area', () => {
    // Arrange
    // one empty cell and one stacked cell, plus one tray chip, with bleed offset.
    const emptyPoint = { x: 10, y: 20 };
    const filledPoint = { x: 30, y: 40 };
    const trayCenter = { x: 20, y: 80 };
    const offset = { x: 50, y: 60 };

    // Act
    const result = buildSortPlayAreaPolygons({
      boardCells: [
        { point: emptyPoint, chips: null },
        { point: filledPoint, chips: [0] },
      ],
      trayCenter,
      trayChips: [1],
      cellSize: 20,
      cornersAt,
      draggingTray: false,
      offset,
    });

    // Assert
    // 2 board bases -> 2 board stack primitives -> 1 tray base -> 2 tray stack primitives.
    expect(result.floatingCells).toEqual([]);
    expect(result.cells).toHaveLength(7);
    expect(result.cells.map(({ corners }) => corners.length)).toEqual(
      Array(7).fill(4),
    );
    expect(result.cells[0]).toEqual({
      corners: cornersAt({ x: 60, y: 80 }),
      color: BOARD_COLORS.emptyCell,
    });
    expect(result.cells[1]).toEqual({
      corners: cornersAt({ x: 80, y: 100 }),
      color: STACK_CELL_COLOR,
    });
    expect(result.cells[3]?.color).toBe(chipColor(0));
    expect(result.cells[4]).toEqual({
      corners: cornersAt({ x: 70, y: 140 }),
      color: STACK_CELL_COLOR,
    });
    expect(result.cells[6]?.color).toBe(chipColor(1));
  });

  it('should_move_tray_stack_to_floating_cells_when_dragging_tray', () => {
    // Arrange
    const trayCenter = { x: 20, y: 80 };

    // Act
    const result = buildSortPlayAreaPolygons({
      boardCells: [{ point: { x: 10, y: 20 }, chips: null }],
      trayCenter,
      trayChips: [2],
      cellSize: 20,
      cornersAt,
      draggingTray: true,
      offset: { x: 5, y: 10 },
    });

    // Assert
    // board base + tray base stay static; tray stack renders in floating layer (TILE_SCALE = 0.9).
    expect(result.cells).toHaveLength(2);
    expect(result.floatingCells).toHaveLength(2);
    expect(result.floatingCells[1]).toEqual({
      corners: cornersAt({ x: 25, y: 90 }, 0.9),
      color: chipColor(2),
    });
  });

  it('should_align_count_label_with_top_chip_when_stack_grows', () => {
    // Arrange
    const cells = chipStackPolygons(
      { x: 30, y: 100 },
      20,
      [0, 1, 2],
      cornersAt,
    );

    // Act
    const topY = chipTowerTopY(100, 3, 20);

    // Assert
    expect(cells[cells.length - 1]?.corners).toEqual(
      cornersAt({ x: 30, y: topY }, 0.9),
    );
  });

  it('should_draw_only_valid_polygons_when_a_color_contains_short_paths', () => {
    // Arrange
    const square = projection.cornersOf(new SquareCoord(0, 0));
    const cells = [
      { corners: [], color: '#111111' },
      { corners: square.slice(0, 2), color: '#111111' },
      { corners: square, color: '#111111' },
    ];
    const builder = Skia.PathBuilder.Make();
    const make = jest.spyOn(Skia.PathBuilder, 'Make').mockReturnValue(builder);
    const moveTo = jest.spyOn(builder, 'moveTo');
    const lineTo = jest.spyOn(builder, 'lineTo');
    const close = jest.spyOn(builder, 'close');

    // Act
    const layers = buildPolygonLayers(cells);

    // Assert
    expect(layers).toHaveLength(1);
    expect(moveTo).toHaveBeenCalledTimes(1);
    expect(lineTo).toHaveBeenCalledTimes(3);
    expect(close).toHaveBeenCalledTimes(1);
    make.mockRestore();
    moveTo.mockRestore();
    lineTo.mockRestore();
    close.mockRestore();
  });

  it('should_preserve_painter_draw_order_when_batching_square_polygons', () => {
    // Arrange
    // two runs of `#111111` separated by `#222222`.
    const cells = [
      {
        corners: projection.cornersOf(new SquareCoord(0, 0)),
        color: '#111111',
      },
      {
        corners: projection.cornersOf(new SquareCoord(1, 0)),
        color: '#111111',
      },
      {
        corners: projection.cornersOf(new SquareCoord(0, 1)),
        color: '#222222',
      },
      {
        corners: projection.cornersOf(new SquareCoord(0, 2)),
        color: '#111111',
      },
    ];

    const builder = Skia.PathBuilder.Make();
    const make = jest.spyOn(Skia.PathBuilder, 'Make').mockReturnValue(builder);
    const moveTo = jest.spyOn(builder, 'moveTo');
    const lineTo = jest.spyOn(builder, 'lineTo');
    const close = jest.spyOn(builder, 'close');

    // Act
    const layers = buildOrderedPolygonLayers(cells);

    // Assert
    expect(moveTo.mock.calls.slice(0, 1)).toEqual([[-10, -10]]);
    expect(lineTo.mock.calls.slice(0, 3)).toEqual([
      [10, -10],
      [10, 10],
      [-10, 10],
    ]);
    expect(lineTo).toHaveBeenCalledTimes(12);
    expect(close).toHaveBeenCalledTimes(4);
    make.mockRestore();
    moveTo.mockRestore();
    lineTo.mockRestore();
    close.mockRestore();

    expect(layers.map((layer) => layer.color)).toEqual([
      '#111111',
      '#222222',
      '#111111',
    ]);
  });
});
