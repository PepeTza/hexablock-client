import { HexBoardProjectionTestAPI } from '@test/builders/board-drawing/hex-board-projection-test-api';

describe('HexBoardProjection', () => {
  let api: HexBoardProjectionTestAPI;

  beforeEach(() => {
    api = new HexBoardProjectionTestAPI();
  });

  it('should_return_pointy_top_vertices_when_projecting_a_cell', () => {
    // Given (D-21)
    api.givenTheOriginAt(10, 20).givenACellSizeOf(8);

    // When
    api.whenTheCornersOfTheCellAreProjected(1, 2);

    // Then
    api.thenTheCornersArePointyTop();
  });

  it('should_shrink_a_cells_corners_when_a_scale_is_given', () => {
    // Given
    api.givenTheOriginAt(10, 20).givenACellSizeOf(8);

    // When
    api.whenTheCornersOfTheCellAreProjected(1, 2, 0.5);

    // Then: half the cell size.
    api.thenTheBottomCornerIsBelowTheCentreBy(4).thenEveryCornerIsAt(4);
  });

  it('should_scale_vertices_when_projecting_around_a_custom_center', () => {
    // Given
    api.givenTheOriginAt(10, 20).givenACellSizeOf(12);

    // When
    api.whenCornersAreProjectedAround(3, -7, 0.5);

    // Then
    api.thenTheBottomCornerIsBelowTheCentreBy(6).thenEveryCornerIsAt(6);
  });

  it('should_round_trip_when_projecting_all_61_board_cells', () => {
    // Given
    api.givenTheOriginAt(143, 185).givenACellSizeOf(26);

    // When
    api.whenEveryCellOfABoardOfRadiusIsReadBack(4);

    // Then
    api.thenEveryCellIsFoundAgain(61);
  });

  it('should_choose_the_adjacent_cell_when_the_pointer_is_past_the_boundary', () => {
    // Given
    api.givenACellSizeOf(20);

    // When
    api.whenThePointerIsAt(19, 0);

    // Then
    api.thenThePointerIsOnTheCell(1, 0);
  });

  it('should_find_the_cell_when_the_pointer_is_near_its_lower_edge', () => {
    // Given: the row is the coordinate the pointer is least sure of.
    api.givenACellSizeOf(20);

    // When
    api.whenThePointerIsAt(44, 45);

    // Then
    api.thenThePointerIsOnTheCell(1, 1);
  });

  it('should_find_the_cell_when_the_pointer_is_near_its_west_edge', () => {
    // Given: the column is the coordinate the pointer is least sure of.
    api.givenACellSizeOf(20);

    // When
    api.whenThePointerIsAt(35, 31);

    // Then
    api.thenThePointerIsOnTheCell(1, 1);
  });

  it('should_reject_a_non_positive_cell_size_when_constructed', () => {
    // Given
    api.givenACellSizeOf(0);

    // When
    api.whenTheProjectionIsBuilt();

    // Then
    api.thenItIsRefusedWith(RangeError);
  });
});
