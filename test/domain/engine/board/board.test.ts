import { BoardTestAPI } from '@test/builders/board/board-test-api';

describe('Board', () => {
  describe('shapes', () => {
    it('should_have_61_distinct_cells_when_radius_is_4', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(4);

      // When
      api.whenCreatingTheBoard();

      // Then
      api.thenTheShapeSizeIs(61).thenTheBoardHasDistinctCells(61);
    });

    it('should_have_19_cells_bounded_by_radius_when_radius_is_2', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2);

      // When
      api.whenCreatingTheBoard();

      // Then
      api
        .thenTheShapeSizeIs(19)
        .thenItContainsHexCell(2, -2)
        .thenItDoesNotContainHexCell(3, 0);
    });

    it.each([
      ['negative', -1],
      ['not_an_integer', 1.5],
    ] as const)('should_throw_when_radius_is_%s', (_caseName, radius) => {
      // Given
      const api = new BoardTestAPI().givenARadius(radius);

      // When
      api.whenCreatingTheBoard();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_contain_only_given_cells_when_shape_is_free_form', () => {
      // Given
      const api = new BoardTestAPI().givenAFreeFormShape(
        [0, 0],
        [1, 0],
        [5, -3],
      );

      // When
      api.whenCreatingTheBoard();

      // Then
      api
        .thenTheShapeSizeIs(3)
        .thenItContainsHexCell(5, -3)
        .thenItDoesNotContainHexCell(2, 0);
    });

    it('should_ignore_duplicates_when_free_form_repeats_a_coord', () => {
      // Given
      const api = new BoardTestAPI().givenAFreeFormShape(
        [0, 0],
        [1, 0],
        [0, 0],
      );

      // When
      api.whenCreatingTheBoard();

      // Then
      api.thenTheShapeSizeIs(2);
    });

    it('should_throw_when_free_form_shape_is_empty', () => {
      // Given
      const api = new BoardTestAPI().givenAFreeFormShape();

      // When
      api.whenCreatingTheBoard();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_keep_every_cell_inside_when_rotating_hexagon_shape', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(4);

      // When
      api.whenRotatingEveryShapeCell(1);

      // Then
      api.thenAllRotatedCellsStayInside();
    });

    it('should_leave_shape_when_rotating_free_form_cell', () => {
      // Given
      const api = new BoardTestAPI().givenAFreeFormShape([0, 0], [1, 0]);

      // When
      api.whenRotatingCell(1, 0, 1);

      // Then
      api.thenNoRotatedCellStaysInside();
    });
  });

  describe('cells', () => {
    it.each(['color', 'piece-id', 'color-stack', 'tile'] as const)(
      'should_store_cell_when_set_inside_board_for_%s',
      (cellKind) => {
        // Given
        const api = new BoardTestAPI().givenARadius(4);

        // When
        api.whenPlacingSampleCell(cellKind, 1, -2);

        // Then
        api.thenThePlacedSampleIsStoredAt(1, -2);
      },
    );

    it('should_be_empty_when_board_is_new', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2);

      // When
      api.whenCreatingTheBoard();

      // Then
      api.thenEveryCellIsEmpty();
    });

    it('should_be_empty_when_cell_is_cleared', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2).givenACellAt(0, 0, 'blue');

      // When
      api.whenRemoving(0, 0);

      // Then
      api.thenTheCellIsEmpty(0, 0).thenTheHexCellIsEmpty(0, 0);
    });

    it('should_throw_when_setting_cell_outside_board', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2);

      // When
      api.whenPlacing(3, 0, 'red');

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_throw_when_reading_cell_outside_board', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2);

      // When
      api.whenReading(0, 3);

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_throw_when_removing_cell_outside_board', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2);

      // When
      api.whenRemoving(0, 3);

      // Then
      api.thenItIsRefusedWith(RangeError);
    });
  });

  describe('neighbourhood and axes', () => {
    it('should_return_six_neighbours_when_cell_is_centre', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(4);

      // When
      api.whenQueryingNeighbours(0, 0);

      // Then
      api.thenNeighbourCountIs(6);
    });

    it('should_return_three_neighbours_when_cell_is_corner_of_radius_4_board', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(4);

      // When
      api.whenQueryingNeighbours(4, 0);

      // Then
      api.thenSortedNeighboursAre(['3,0', '3,1', '4,-1']);
    });

    it.each(['Q', 'R', 'S'] as const)(
      'should_return_nine_lines_covering_61_cells_when_board_has_radius_4_along_%s',
      (axis) => {
        // Given
        const api = new BoardTestAPI().givenARadius(4);

        // When
        api.whenQueryingLines(axis);

        // Then
        api
          .thenLineLengthsSortedAre([5, 5, 6, 6, 7, 7, 8, 8, 9])
          .thenLinesCoverDistinctCells(61);
      },
    );

    it('should_stop_line_at_gap_when_shape_is_free_form', () => {
      // Given: one row with a gap at (2, 0).
      const api = new BoardTestAPI().givenAFreeFormShape(
        [0, 0],
        [1, 0],
        [3, 0],
        [4, 0],
      );

      // When
      api.whenQueryingLines('R');

      // Then
      api.thenTheLinesAre([
        ['0,0', '1,0'],
        ['3,0', '4,0'],
      ]);
    });
  });

  describe('clone', () => {
    it('should_not_change_original_when_clone_is_modified', () => {
      // Given
      const api = new BoardTestAPI().givenARadius(2).givenATileAt(0, 0, 4);

      // When
      api.whenCloningAndModifying([0, 0], [1, 0]);

      // Then
      api
        .thenTheCloneStartedWithTheOriginalCellAt(0, 0)
        .thenTheOriginalKeptItsInitialCellAt(0, 0)
        .thenTheHexCellIsEmpty(1, 0)
        .thenTheCloneCellIsEmpty(0, 0);
    });
  });

  describe('3D coordinate independence', () => {
    it('should_build_shape_from_custom_coord_geometry_when_not_hexagonal', () => {
      // Given
      const api = new BoardTestAPI().givenACubeBoardOfRadius(1);

      // When
      api.whenCreatingTheBoard();

      // Then
      api
        .thenTheShapeSizeIs(7)
        .thenItContainsCubeCell(0, 0, 1)
        .thenItDoesNotContainCubeCell(1, 1, 1);
    });

    it('should_keep_original_when_cloned_on_3d_cube_board', () => {
      // Given
      const api = new BoardTestAPI()
        .givenACubeBoardOfRadius(1)
        .givenACubeCellAt(0, 0, 1, 'red');

      // When
      api.whenCloningCubeAndRemoving(0, 0, 1);

      // Then
      api
        .thenTheCubeOriginalStillHas(0, 0, 1, 'red')
        .thenTheCubeCloneCellIsEmpty(0, 0, 1);
    });

    it('should_find_neighbours_when_3d_cube_geometry_is_injected', () => {
      // Given
      const api = new BoardTestAPI().givenACubeBoardOfRadius(1);

      // When
      api.whenQueryingCubeNeighbours();

      // Then
      api.thenNeighbourCountIs(6);
    });

    it('should_find_lines_when_3d_cube_geometry_is_injected', () => {
      // Given
      const api = new BoardTestAPI().givenACubeBoardOfRadius(1);

      // When
      api.whenQueryingCubeLines();

      // Then
      api.thenIncludesALineOfLength(3);
    });
  });
});
