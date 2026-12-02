import { fitBoard } from '@adapters/presentation/board/board-layout';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import { PORTRAIT_LAYOUT } from '@frameworks/ui/layout/portrait-layout';
import {
  aFittedBoard,
  aHexBoard,
  aHexBoardExtent,
  boardAreaOn,
  SCREENS,
} from '@test/builders/screen-layout-test-builder';

const SCREEN_CASES = Object.entries(SCREENS);

describe('fitBoard', () => {
  it.each(SCREEN_CASES)(
    'should_fit_the_board_and_its_tray_inside_the_area_when_the_screen_is_a_%s',
    (_, screen) => {
      // Arrange: a large board with three cell units of tray under it.
      const area = boardAreaOn(screen);
      const extent = aHexBoardExtent(4, 3);

      // Act
      const fit = aFittedBoard(area, extent);

      // Assert (RNF-07): nothing is clipped, the gutters are kept.
      expect(fit.cellSize).toBeGreaterThan(0);
      expect(fit.width).toBeLessThanOrEqual(
        area.width - 2 * PORTRAIT_LAYOUT.gutter,
      );
      expect(fit.height).toBeLessThanOrEqual(area.height);
    },
  );

  it.each(SCREEN_CASES)(
    'should_draw_every_cell_inside_the_board_when_the_screen_is_a_%s',
    (_, screen) => {
      // Arrange
      const extent = aHexBoardExtent(3);

      // Act
      const fit = aFittedBoard(boardAreaOn(screen), extent);

      // Assert: each hex cell, one cell size around its centre, is inside.
      const projection = new HexBoardProjection(fit.origin, fit.cellSize);
      const tolerance = 1e-9;
      for (const coord of aHexBoard(3)) {
        const { x, y } = projection.centerOf(coord);
        expect(x - fit.cellSize).toBeGreaterThanOrEqual(-tolerance);
        expect(x + fit.cellSize).toBeLessThanOrEqual(fit.width + tolerance);
        expect(y - fit.cellSize).toBeGreaterThanOrEqual(-tolerance);
        expect(y + fit.cellSize).toBeLessThanOrEqual(fit.height + tolerance);
      }
    },
  );

  it('should_keep_the_board_within_the_content_width_when_the_screen_is_a_tablet', () => {
    // Arrange
    const area = boardAreaOn(SCREENS.tablet);

    // Act
    const fit = aFittedBoard(area, aHexBoardExtent(2));

    // Assert: readable, not stretched across the whole tablet.
    expect(fit.width).toBeLessThanOrEqual(PORTRAIT_LAYOUT.maxContentWidth);
    expect(fit.contentWidth).toBe(PORTRAIT_LAYOUT.maxContentWidth);
  });

  it('should_shrink_the_cells_to_the_height_when_the_controls_leave_little_room', () => {
    // Arrange: a short area, as on a small phone with a tall header.
    const area = boardAreaOn(SCREENS.smallPhone, 400);
    const extent = aHexBoardExtent(4);

    // Act
    const fit = aFittedBoard(area, extent);

    // Assert: the height decides, the board still fits.
    expect(fit.height).toBeCloseTo(area.height);
    expect(fit.width).toBeLessThan(area.width - 2 * PORTRAIT_LAYOUT.gutter);
  });

  it('should_draw_nothing_when_the_area_is_not_measured_yet', () => {
    // Act
    const fit = fitBoard(
      { width: 0, height: 0 },
      aHexBoardExtent(2),
      PORTRAIT_LAYOUT,
    );

    // Assert: no cell size, so no projection is built (D-30).
    expect(fit).toBeNull();
  });

  it('should_draw_nothing_when_the_area_is_narrower_than_the_gutters', () => {
    // Act
    const fit = fitBoard(
      { width: 2 * PORTRAIT_LAYOUT.gutter, height: 400 },
      aHexBoardExtent(2),
      PORTRAIT_LAYOUT,
    );

    // Assert
    expect(fit).toBeNull();
  });
});
