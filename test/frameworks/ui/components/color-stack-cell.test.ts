import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  buildSortPlayAreaPolygons,
  sortCanvasOffset,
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
import {
  ARCILLA_GEOMETRY,
  arcillaTileAt,
} from '@frameworks/ui/theme/arcilla-theme';
import { BOARD_COLORS } from '@frameworks/ui/theme/board-colors';
import { Skia } from '@shopify/react-native-skia';
import { SquareCoord, SquareProjection } from '@test/builders/square-geometry';

const projection = new SquareProjection({ x: 0, y: 0 }, 20);
const cornersAt = (point: BoardPoint, scale?: number) =>
  projection.cornersAt(point, scale);

describe('ColorStackCell polygons', () => {
  it('should_emit_recessed_empty_cell_only_when_chips_are_null', () => {
    // Arrange
    const point = { x: 40, y: 50 };

    // Act
    const cells = colorStackPolygons(point, 20, null, cornersAt);

    // Assert
    expect(cells).toHaveLength(1);
    expect(cells[0]?.corners).toEqual(cornersAt(point));
    expect(cells[0]?.color).toBe(BOARD_COLORS.emptyCell);
    expect(cells[0]?.kind).toBe('recess');
  });

  it('should_emit_recess_base_then_beveled_tiles_bottom_to_top_with_top_symbol_only', () => {
    // Arrange
    const point = { x: 40, y: 50 };
    const topSwatch = arcillaTileAt(1);

    // Act
    const cells = colorStackPolygons(point, 20, [0, 1], cornersAt);

    // Assert
    expect(cells).toHaveLength(3);
    expect(cells[0]?.kind).toBe('recess');
    expect(cells[0]?.color).toBe(STACK_CELL_COLOR);
    expect(cells[1]?.kind).toBe('tile');
    expect(cells[1]?.color).toBe(chipColor(0));
    expect(cells[1]?.corners).toEqual(
      cornersAt(point, ARCILLA_GEOMETRY.tileScale),
    );
    expect(cells[1]?.symbol).toBeUndefined();
    expect(cells[2]?.kind).toBe('tile');
    expect(cells[2]?.color).toBe(topSwatch.face);
    expect(cells[2]?.symbol).toBe(topSwatch.symbol);
    expect(cells[2]?.corners[0]?.y).toBeLessThan(41);
  });

  it('should_order_bases_before_stacks_and_shift_by_bleed_when_building_play_area', () => {
    // Arrange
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
    // 2 board bases -> 1 board tile -> 1 tray base -> 1 tray tile.
    expect(result.floatingCells).toEqual([]);
    expect(result.cells).toHaveLength(5);
    expect(result.cells.map(({ corners }) => corners.length)).toEqual(
      Array(5).fill(4),
    );
    expect(result.cells[0]?.corners).toEqual(cornersAt({ x: 60, y: 80 }));
    expect(result.cells[0]?.color).toBe(BOARD_COLORS.emptyCell);
    expect(result.cells[1]?.corners).toEqual(cornersAt({ x: 80, y: 100 }));
    expect(result.cells[1]?.color).toBe(STACK_CELL_COLOR);
    expect(result.cells[2]?.color).toBe(chipColor(0));
    expect(result.cells[3]?.corners).toEqual(cornersAt({ x: 70, y: 140 }));
    expect(result.cells[3]?.color).toBe(STACK_CELL_COLOR);
    expect(result.cells[4]?.color).toBe(chipColor(1));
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
    expect(result.cells).toHaveLength(2);
    expect(result.floatingCells).toHaveLength(1);
    expect(result.floatingCells[0]?.corners).toEqual(
      cornersAt({ x: 25, y: 90 }, ARCILLA_GEOMETRY.tileScale),
    );
    expect(result.floatingCells[0]?.color).toBe(chipColor(2));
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
      cornersAt({ x: 30, y: topY }, ARCILLA_GEOMETRY.tileScale),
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

it('keeps tower height and trims invisible horizontal margins on phones', () => {
  expect(sortCanvasOffset(360, 320, 90)).toEqual({ x: 32, y: 90 });
  expect(sortCanvasOffset(1024, 480, 90)).toEqual({ x: 90, y: 90 });
});

it('batches disjoint Sort bases while keeping the exact stack paint order', () => {
  const { cells } = buildSortPlayAreaPolygons({
    boardCells: Array.from({ length: 12 }, (_, index) => ({
      point: { x: index * 60, y: 30 },
      chips: index === 0 ? [0, 1, 0] : null,
    })),
    trayCenter: { x: 150, y: 200 },
    trayChips: [2, 0],
    cellSize: 20,
    cornersAt,
    draggingTray: false,
  });
  const bases = buildPolygonLayers(cells.slice(0, 12));
  const stacks = buildOrderedPolygonLayers(cells.slice(12));
  expect(
    buildOrderedPolygonLayers(cells, 12).map((layer) => layer.color),
  ).toEqual([...bases, ...stacks].map((layer) => layer.color));
});
