import {
  buildSortPlayAreaCells,
  chipColor,
  chipStackHexCells,
  chipTowerTopY,
  colorStackHexCells,
  STACK_CELL_COLOR,
} from '@frameworks/ui/components/ColorStackCell';
import { buildOrderedHexLayers } from '@frameworks/ui/components/SkiaHexCanvas';
import { BOARD_COLORS } from '@frameworks/ui/theme/board-colors';

describe('ColorStackCell Skia primitives', () => {
  it('should_emit_empty_cell_only_when_chips_are_null', () => {
    // Arrange
    const point = { x: 40, y: 50 };

    // Act
    const cells = colorStackHexCells(point, 20, null);

    // Assert
    expect(cells).toEqual([{ point, size: 20, color: BOARD_COLORS.emptyCell }]);
  });

  it('should_emit_base_then_edge_and_face_bottom_to_top_when_stack_has_chips', () => {
    // Arrange
    const point = { x: 40, y: 50 };

    // Act
    const cells = colorStackHexCells(point, 20, [0, 1]);

    // Assert: base cell first, then bottom chip edge -> face, then top chip edge -> face.
    expect(cells).toHaveLength(5);
    expect(cells[0]).toEqual({ point, size: 20, color: STACK_CELL_COLOR });
    expect(cells[1]?.color).not.toBe(chipColor(0));
    expect(cells[2]?.color).toBe(chipColor(0));
    expect(cells[2]?.point.y).toBe(50);
    expect(cells[4]?.color).toBe(chipColor(1));
    expect(cells[4]?.point.y).toBeLessThan(cells[2]?.point.y ?? 0);
  });

  it('should_order_bases_before_stacks_and_shift_by_bleed_when_building_play_area', () => {
    // Arrange: one empty cell and one stacked cell, plus one tray chip, with bleed offset.
    const emptyPoint = { x: 10, y: 20 };
    const filledPoint = { x: 30, y: 40 };
    const trayCenter = { x: 20, y: 80 };
    const offset = { x: 50, y: 60 };

    // Act
    const result = buildSortPlayAreaCells({
      boardCells: [
        { point: emptyPoint, chips: null },
        { point: filledPoint, chips: [0] },
      ],
      trayCenter,
      trayChips: [1],
      cellSize: 20,
      draggingTray: false,
      offset,
    });

    // Assert: 2 board bases -> 2 board stack primitives -> 1 tray base -> 2 tray stack primitives.
    expect(result.floatingCells).toEqual([]);
    expect(result.cells).toHaveLength(7);
    expect(result.cells[0]).toEqual({
      point: { x: 60, y: 80 },
      size: 20,
      color: BOARD_COLORS.emptyCell,
    });
    expect(result.cells[1]).toEqual({
      point: { x: 80, y: 100 },
      size: 20,
      color: STACK_CELL_COLOR,
    });
    expect(result.cells[3]?.color).toBe(chipColor(0));
    expect(result.cells[4]).toEqual({
      point: { x: 70, y: 140 },
      size: 20,
      color: STACK_CELL_COLOR,
    });
    expect(result.cells[6]?.color).toBe(chipColor(1));
  });

  it('should_move_tray_stack_to_floating_cells_when_dragging_tray', () => {
    // Arrange & Act
    const result = buildSortPlayAreaCells({
      boardCells: [{ point: { x: 10, y: 20 }, chips: null }],
      trayCenter: { x: 20, y: 80 },
      trayChips: [2],
      cellSize: 20,
      draggingTray: true,
      offset: { x: 5, y: 10 },
    });

    // Assert: board base + tray base stay static; tray stack renders in floating layer (TILE_SCALE = 0.9).
    expect(result.cells).toHaveLength(2);
    expect(result.floatingCells).toHaveLength(2);
    expect(result.floatingCells[1]).toEqual({
      point: { x: 25, y: 90 },
      size: 18,
      color: chipColor(2),
    });
  });

  it('should_align_count_label_with_top_chip_when_stack_grows', () => {
    // Arrange
    const cells = chipStackHexCells({ x: 30, y: 100 }, 20, [0, 1, 2]);

    // Act
    const topY = chipTowerTopY(100, 3, 20);

    // Assert
    expect(topY).toBe(cells[cells.length - 1]?.point.y);
  });

  it('should_preserve_painter_draw_order_while_collapsing_adjacent_colors', () => {
    // Arrange: two runs of `#111111` separated by `#222222`.
    const cells = [
      { point: { x: 0, y: 0 }, size: 10, color: '#111111' },
      { point: { x: 20, y: 0 }, size: 10, color: '#111111' },
      { point: { x: 0, y: 10 }, size: 10, color: '#222222' },
      { point: { x: 0, y: 20 }, size: 10, color: '#111111' },
    ];

    // Act
    const layers = buildOrderedHexLayers(cells);

    // Assert: 3 ordered runs (`#111111` -> `#222222` -> `#111111`) instead of regrouping.
    expect(layers.map((layer) => layer.color)).toEqual([
      '#111111',
      '#222222',
      '#111111',
    ]);
  });
});
