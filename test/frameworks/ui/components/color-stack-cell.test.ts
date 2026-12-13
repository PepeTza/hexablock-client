import {
  buildSortPlayAreaPolygons,
  sortCanvasOffset,
} from '@frameworks/ui/components/ColorStackCell';
import {
  buildOrderedPolygonLayers,
  buildPolygonLayers,
} from '@frameworks/ui/components/SkiaPolygonCanvas';
import { SquareCorners } from '@test/builders/ui-drawing/square-corners';
import { ColorStackTestAPI } from '@test/builders/ui-drawing/color-stack-test-api';

describe('Sort board, tray and chip stack polygons', () => {
  let api: ColorStackTestAPI;

  beforeEach(() => {
    api = new ColorStackTestAPI();
  });

  it('should_paint_board_bases_then_board_stacks_then_the_tray_when_building_the_play_area', () => {
    // Given
    api
      .givenAnEmptyBoardCell()
      .givenABoardCellWithChips(0)
      .givenATrayWithChips(1);

    // When
    api.whenThePlayAreaIsBuilt();

    // Then
    api.thenBasesComeBeforeStacksAndTheTrayComesLast();
  });

  it('should_keep_the_empty_color_only_on_empty_bases_when_building_the_play_area', () => {
    // Given
    api
      .givenAnEmptyBoardCell()
      .givenABoardCellWithChips(0)
      .givenATrayWithChips(1);

    // When
    api.whenThePlayAreaIsBuilt();

    // Then
    api.thenOnlyEmptyBasesKeepTheEmptyColor();
  });

  it('should_shift_every_base_by_the_bleed_when_building_the_play_area', () => {
    // Given
    api
      .givenAnEmptyBoardCell()
      .givenABoardCellWithChips(0)
      .givenATrayWithChips(1)
      .givenABleedOf(50, 60);

    // When
    api.whenThePlayAreaIsBuilt();

    // Then
    api.thenEveryBaseIsShiftedByTheBleed();
  });

  it('should_move_the_tray_stack_to_the_floating_cells_when_the_tray_is_dragged', () => {
    // Given
    api
      .givenAnEmptyBoardCell()
      .givenATrayWithChips(2)
      .givenTheTrayIsDragged()
      .givenABleedOf(5, 10);

    // When
    api.whenThePlayAreaIsBuilt();

    // Then
    api.thenTheTrayStackFloats();
  });

  it('should_keep_the_tray_stack_inline_when_the_tray_is_not_dragged', () => {
    // Given
    api.givenAnEmptyBoardCell().givenATrayWithChips(2);

    // When
    api.whenThePlayAreaIsBuilt();

    // Then
    api.thenTheTrayStackStaysInline();
  });

  it('should_align_the_count_label_with_the_top_chip_when_the_stack_grows', () => {
    // Given
    api.givenAStackOf(3);

    // When
    api.whenTheStackIsDrawn();

    // Then
    api.thenTheTopChipSitsAtTheTopOfTheTower();
  });

  it('should_stack_chips_bottom_to_top_in_their_own_colors_when_the_stack_has_several_chips', () => {
    // Given
    api.givenAStackOf(3);

    // When
    api.whenTheStackIsDrawn();

    // Then
    api.thenChipsRiseInOrderInTheirOwnColors();
  });

  it('should_draw_the_symbol_on_the_top_chip_only_when_the_stack_has_several_chips', () => {
    // Given
    api.givenAStackOf(3);

    // When
    api.whenTheStackIsDrawn();

    // Then
    api.thenOnlyTheTopChipHasASymbol();
  });

  it('should_keep_a_visible_side_when_the_cell_is_tiny', () => {
    // Given
    api.givenATinyAndABigCell();

    // When
    api.whenTheStackIsDrawn();

    // Then
    api.thenTheSideStaysVisibleOnTinyCells();
  });
});

it('keeps tower height and trims invisible horizontal margins on phones', () => {
  expect(sortCanvasOffset(360, 320, 90)).toEqual({ x: 32, y: 90 });
  expect(sortCanvasOffset(1024, 480, 90)).toEqual({ x: 90, y: 90 });
});

it('batches disjoint Sort bases while keeping the exact stack paint order', () => {
  const projection = new SquareCorners(20);
  const { cells } = buildSortPlayAreaPolygons({
    boardCells: Array.from({ length: 12 }, (_, index) => ({
      point: { x: index * 60, y: 30 },
      chips: index === 0 ? [0, 1, 0] : null,
    })),
    trayCenter: { x: 150, y: 200 },
    trayChips: [2, 0],
    cellSize: 20,
    cornersAt: (point, scale) => projection.cornersAt(point, scale),
    draggingTray: false,
  });
  const bases = buildPolygonLayers(cells.slice(0, 12));
  const stacks = buildOrderedPolygonLayers(cells.slice(12));
  expect(
    buildOrderedPolygonLayers(cells, 12).map((layer) => layer.color),
  ).toEqual([...bases, ...stacks].map((layer) => layer.color));
});
