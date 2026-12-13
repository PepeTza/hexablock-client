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
