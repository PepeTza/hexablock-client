import { HexGeometryTestAPI } from '@test/builders/hex-geometry/hex-geometry-test-api';

describe('HexGeometry', () => {
  describe('directions and axes', () => {
    it('should_declare_six_clockwise_directions_when_geometry_is_hexagonal', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenInspectingTheGeometry();

      // Then
      api.thenDirectionsAre([
        'EAST',
        'SOUTH_EAST',
        'SOUTH_WEST',
        'WEST',
        'NORTH_WEST',
        'NORTH_EAST',
      ]);
    });

    it('should_declare_three_cube_axes_when_geometry_is_hexagonal', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenInspectingTheGeometry();

      // Then
      api.thenAxesAre(['Q', 'R', 'S']);
    });

    it('should_expose_origin_at_zero_when_geometry_is_hexagonal', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenInspectingTheGeometry();

      // Then
      api.thenOriginIs(0, 0);
    });

    it('should_expose_six_rotation_steps_when_geometry_is_hexagonal', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenInspectingTheGeometry();

      // Then
      api.thenRotationStepsAre(6);
    });

    it('should_throw_when_direction_does_not_belong_to_geometry', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenMovingInForeignDirection('NORTH');

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_throw_when_axis_does_not_belong_to_geometry', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenQueryingLineAlongForeignAxis('ROW');

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_reject_direction_when_axis_is_expected', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenPassingDirectionWhereAxisIsExpected();

      // Then: compile-time check enforced by `npm run typecheck`, plus runtime guard.
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_reject_axis_when_direction_is_expected', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenPassingAxisWhereDirectionIsExpected();

      // Then: compile-time check enforced by `npm run typecheck`, plus runtime guard.
      api.thenItIsRefusedWith(RangeError);
    });
  });

  describe('neighbours', () => {
    it.each([
      ['EAST', '3,-1'],
      ['SOUTH_EAST', '2,0'],
      ['SOUTH_WEST', '1,0'],
      ['WEST', '1,-1'],
      ['NORTH_WEST', '2,-2'],
      ['NORTH_EAST', '3,-2'],
    ] as const)(
      'should_return_offset_cell_when_moving_one_step_%s',
      (direction, expected) => {
        // Given
        const api = new HexGeometryTestAPI().givenCell(2, -1);

        // When
        api.whenMovingOneStep(direction);

        // Then
        api.thenResultCoordIs(expected);
      },
    );

    it('should_return_six_distinct_neighbours_when_cell_is_any_coord', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(-3, 5);

      // When
      api.whenQueryingNeighbours();

      // Then
      api
        .thenResultListHasLength(6)
        .thenResultListCellsAreDistinct()
        .thenResultListExcludesSourceCell();
    });
  });

  describe('line', () => {
    it.each([
      ['R', '-4,0', '4,0'],
      ['Q', '0,-4', '0,4'],
      ['S', '-4,4', '4,-4'],
    ] as const)(
      'should_return_nine_ordered_cells_when_line_crosses_centre_along_%s',
      (axis, first, last) => {
        // Given
        const api = new HexGeometryTestAPI()
          .givenInsideRadius(4)
          .givenCell(0, 0);

        // When
        api.whenQueryingLineAlong(axis);

        // Then
        api
          .thenResultListHasLength(9)
          .thenResultListEndsAre(first, last)
          .thenResultListIncludes(0, 0);
      },
    );

    it('should_return_five_cells_when_line_runs_along_edge_of_radius_4_board', () => {
      // Given
      const api = new HexGeometryTestAPI()
        .givenInsideRadius(4)
        .givenCell(2, -4);

      // When
      api.whenQueryingLineAlong('R');

      // Then
      api.thenResultListKeysAre(['0,-4', '1,-4', '2,-4', '3,-4', '4,-4']);
    });

    it('should_return_empty_line_when_coord_is_outside', () => {
      // Given
      const api = new HexGeometryTestAPI().givenInsideRadius(4).givenCell(5, 0);

      // When
      api.whenQueryingLineAlong('R');

      // Then
      api.thenResultListIsEmpty();
    });
  });

  describe('ring', () => {
    it('should_return_only_centre_when_ring_radius_is_zero', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(1, 1);

      // When
      api.whenQueryingRing(0);

      // Then
      api.thenResultListKeysAre(['1,1']);
    });

    it.each([1, 2, 3])(
      'should_return_six_times_radius_cells_when_ring_radius_is_%i',
      (radius) => {
        // Given
        const api = new HexGeometryTestAPI().givenCell(0, 0);

        // When
        api.whenQueryingRing(radius);

        // Then
        api
          .thenResultListHasLength(6 * radius)
          .thenResultListCellsAreDistinct()
          .thenEveryRingCellIsAtDistance(radius);
      },
    );

    it('should_return_neighbours_when_ring_radius_is_one', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(2, -3);

      // When
      api.whenQueryingRing(1);

      // Then
      api.thenRingMatchesNeighboursOf(2, -3);
    });

    it.each([
      ['negative', -1],
      ['not_an_integer', 1.5],
    ] as const)('should_throw_when_ring_radius_is_%s', (_caseName, radius) => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenQueryingRing(radius);

      // Then
      api.thenItIsRefusedWith(RangeError);
    });
  });

  describe('rotate', () => {
    it('should_rotate_east_neighbour_to_south_east_when_rotating_one_step', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenRotatingDirectionFromOrigin('EAST', 1);

      // Then
      api.thenResultMatchesDirectionFromOrigin('SOUTH_EAST');
    });

    it('should_return_same_coord_when_rotating_six_steps', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(3, -1);

      // When
      api.whenRotating(6);

      // Then
      api.thenResultMatchesOriginalCell();
    });

    it('should_rotate_counter_clockwise_when_steps_are_negative', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(3, -1);

      // When
      api.whenRotatingAndReversing(-1, 5);

      // Then
      api.thenRoundTripMatchesOriginalCell().thenResultMatchesEquivalentTurn();
    });

    it('should_throw_when_rotation_steps_are_not_an_integer', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(0, 0);

      // When
      api.whenRotating(1.5);

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_rotate_around_centre_when_centre_is_given', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(3, 3);

      // When
      api.whenRotating(1, [2, 3]);

      // Then
      api.thenResultCoordIs('2,4');
    });
  });

  describe('translate', () => {
    it('should_move_cell_by_offset_when_translating', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCell(1, 1);

      // When
      api.whenTranslating([0, 0], [3, -2]);

      // Then
      api.thenResultCoordIs('4,-1');
    });
  });

  describe('coordinates', () => {
    it('should_be_equal_when_coords_have_same_q_and_r', () => {
      // Given
      const api = new HexGeometryTestAPI().givenCoords([2, -1], [2, -1]);

      // When
      api.whenComparingCoords();

      // Then
      api.thenCoordsAreEqual();
    });

    it.each([
      ['q_differs', [2, -1] as const, [3, -1] as const],
      ['r_differs', [2, -1] as const, [2, 0] as const],
    ])(
      'should_not_be_equal_when_hex_coords_differ_on_%s',
      (_axis, first, second) => {
        // Given
        const api = new HexGeometryTestAPI().givenCoords(first, second);

        // When
        api.whenComparingCoords();

        // Then
        api.thenCoordsAreNotEqual();
      },
    );

    it('should_derive_s_when_coord_is_created', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenCreatingCoord(3, -1);

      // Then
      api.thenDerivedSIs(-2);
    });

    it.each([
      ['q', 0.5, 1],
      ['r', 1, 0.5],
    ] as const)(
      'should_throw_when_%s_component_is_not_an_integer',
      (_component, q, r) => {
        // Given
        const api = new HexGeometryTestAPI();

        // When
        api.whenCreatingCoord(q, r);

        // Then
        api.thenItIsRefusedWith(RangeError);
      },
    );

    it('should_store_zero_when_component_is_negative_zero', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenCreatingCoord(-0, -0);

      // Then
      api.thenNegativeZeroIsNormalised();
    });

    it('should_accept_only_hex_coords_when_comparing_for_equality', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenComparingHexCoordWithForeignICoord();

      // Then: compile-time check enforced by `npm run typecheck`.
      api.thenForeignEqualsIsRejectedAtCompileTime();
    });

    it('should_reject_values_without_key_when_icoord_is_expected', () => {
      // Given
      const api = new HexGeometryTestAPI();

      // When
      api.whenPassingValuesWithoutKeyAsICoord();

      // Then: compile-time checks enforced by `npm run typecheck`.
      api.thenValuesWithoutKeyAreRejected();
    });
  });
});
