import { BoardLayoutTestAPI } from '@test/builders/board-drawing/board-layout-test-api';
import { SCREEN_KINDS } from '@test/builders/board-drawing/screen-mother';

describe('fitBoard', () => {
  let api: BoardLayoutTestAPI;

  beforeEach(() => {
    api = new BoardLayoutTestAPI();
  });

  it.each(SCREEN_KINDS)(
    'should_fit_the_board_and_its_tray_inside_the_area_when_the_screen_is_a_%s',
    (screen) => {
      // Given (RNF-07): a large board with three cell units of tray under it.
      api
        .givenTheScreenOf(screen)
        .givenAHexBoardOfRadius(4)
        .givenATrayUnderTheBoard(3);

      // When
      api.whenTheDrawingIsFitted();

      // Then: the gutters are kept.
      api.thenNothingIsClipped();
    },
  );

  it.each(SCREEN_KINDS)(
    'should_draw_every_cell_inside_the_board_when_the_screen_is_a_%s',
    (screen) => {
      // Given
      api.givenTheScreenOf(screen).givenAHexBoardOfRadius(3);

      // When
      api.whenTheDrawingIsFitted();

      // Then
      api.thenEveryCellIsInside();
    },
  );

  it('should_draw_every_cell_inside_the_board_when_the_drawing_is_off_centre', () => {
    // Given: a drawing whose centre is not the origin.
    api.givenAHexBoardOfRadius(1).givenTheDrawingIsOffCentre();

    // When
    api.whenTheDrawingIsFitted();

    // Then
    api.thenEveryCellIsInside();
  });

  it('should_keep_the_board_within_the_content_width_when_the_screen_is_a_tablet', () => {
    // Given
    api.givenTheScreenOf('tablet').givenAHexBoardOfRadius(2);

    // When
    api.whenTheDrawingIsFitted();

    // Then
    api.thenItStaysWithinTheContentWidth();
  });

  it('should_shrink_the_cells_to_the_height_when_the_controls_leave_little_room', () => {
    // Given: a small phone with a tall header.
    api
      .givenTheScreenOf('small-phone')
      .givenTheHeaderAndControlsTake(400)
      .givenAHexBoardOfRadius(4);

    // When
    api.whenTheDrawingIsFitted();

    // Then: the board still fits.
    api.thenTheHeightDecides();
  });

  it('should_keep_only_the_margin_when_there_is_nothing_to_draw', () => {
    // Given: an empty tray, for example.
    api.givenNothingToDraw();

    // When
    api.whenTheDrawingIsFitted();

    // Then
    api.thenOnlyTheMarginIsKept();
  });

  it('should_draw_nothing_when_the_area_is_not_measured_yet', () => {
    // Given
    api.givenTheAreaIsNotMeasuredYet();

    // When
    api.whenTheDrawingIsFitted();

    // Then (D-30)
    api.thenNothingIsDrawn();
  });

  it('should_draw_nothing_when_the_area_is_narrower_than_the_gutters', () => {
    // Given
    api.givenAnAreaNarrowerThanTheGutters();

    // When
    api.whenTheDrawingIsFitted();

    // Then
    api.thenNothingIsDrawn();
  });
});
