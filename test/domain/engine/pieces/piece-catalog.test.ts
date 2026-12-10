import { PieceCatalogTestAPI } from '@test/builders/piece-catalog/piece-catalog-test-api';

/** A line of three cells to the east, then one cell north-west of its end. */
const HOOK = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, -1],
] as const;

/** A straight line of three cells, west to east, centred on its middle cell. */
const LINE_3 = [
  [0, 0],
  [-1, 0],
  [1, 0],
] as const;

describe('PieceCatalog', () => {
  describe('validation and lookup', () => {
    it('should_reject_catalog_when_ids_repeat', () => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('p1', [[0, 0]])
        .givenAShape('p1', [
          [0, 0],
          [1, 0],
        ]);

      // When
      api.whenBuildingTheCatalog();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_reject_catalog_when_two_shapes_are_rotations', () => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('east', [
          [0, 0],
          [1, 0],
        ])
        .givenAShape('south-east', [
          [0, 0],
          [0, 1],
        ]);

      // When
      api.whenBuildingTheCatalog();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_reject_catalog_when_a_shape_is_rotated_and_recentred', () => {
      // Given: turned 120° and moved so another cell is the rotation centre.
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('hook', HOOK)
        .givenATurnedAndCentredShape('hook-copy', HOOK, 2, 1);

      // When
      api.whenBuildingTheCatalog();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_accept_mirror_image_shape_when_pieces_never_flip', () => {
      // Given: the same hook with its last cell south-west of the end instead.
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('hook', HOOK)
        .givenAShape('hook-mirror', [
          [0, 0],
          [1, 0],
          [2, 0],
          [1, 1],
        ]);

      // When
      api.whenBuildingTheCatalog();

      // Then: RN-03, mirror images are distinct shapes.
      api.thenCatalogContains('hook', 'hook-mirror');
    });

    it('should_reject_catalog_when_shape_exceeds_max_cells', () => {
      // Given
      const api = new PieceCatalogTestAPI().givenMaxCells(2).givenAShape('p3', [
        [0, 0],
        [1, 0],
        [-1, 0],
      ]);

      // When
      api.whenBuildingTheCatalog();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it.each([
      [
        'not_connected',
        [
          [0, 0],
          [2, 0],
        ] as const,
      ],
      [
        'missing_origin',
        [
          [1, 0],
          [2, 0],
        ] as const,
      ],
      [
        'repeating_a_cell',
        [
          [0, 0],
          [1, 0],
          [0, 0],
        ] as const,
      ],
      ['empty', [] as const],
    ])('should_reject_catalog_when_shape_is_%s', (shapeId, cells) => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape(shapeId, cells);

      // When
      api.whenBuildingTheCatalog();

      // Then
      api.thenItIsRefusedWith(RangeError);
    });

    it('should_report_clear_error_when_cell_is_not_integer_pair', () => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenRawCatalogData({
          shapes: [
            { id: 'p1', cells: [[0, 0]] },
            {
              id: 'p2',
              cells: [
                [0, 0],
                [1.5, 0],
              ],
            },
          ],
        });

      // When
      api.whenBuildingTheCatalog();

      // Then
      api
        .thenItIsRefusedWith(TypeError)
        .thenTheErrorMessageIs(
          'shapes[1].cells[1] must be a [q, r] pair of integers',
        );
    });

    it('should_return_shape_when_id_exists', () => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('p1', [[0, 0]]);

      // When
      api.whenLookingUp('p1');

      // Then
      api.thenTheFoundShapeIs('p1');
    });

    it('should_throw_when_id_is_unknown', () => {
      // Given
      const api = new PieceCatalogTestAPI()
        .givenMaxCells(5)
        .givenAShape('p1', [[0, 0]]);

      // When
      api.whenLookingUp('p9');

      // Then
      api.thenItIsRefusedWith(RangeError);
    });
  });

  describe('pieces taken from the catalog', () => {
    it('should_turn_line_to_south_east_when_rotated_once', () => {
      // Given
      const api = new PieceCatalogTestAPI().givenAShape('line-3', LINE_3);

      // When
      api.whenRotatingPiece('line-3', 1);

      // Then
      api.thenPieceCellsAre([
        [0, -1],
        [0, 0],
        [0, 1],
      ]);
    });

    it('should_return_same_cells_when_rotated_full_turn', () => {
      // Given
      const api = new PieceCatalogTestAPI().givenAShape('line-3', LINE_3);

      // When
      api.whenRotatingFullTurn('line-3');

      // Then
      api.thenPieceRotationIs(0).thenPieceCellsMatchShape('line-3');
    });

    it('should_place_cells_around_anchor_when_placed_at_cell', () => {
      // Given
      const api = new PieceCatalogTestAPI().givenAShape('line-3', LINE_3);

      // When
      api.whenPlacingPieceAt('line-3', 3, -2, 1);

      // Then
      api.thenPieceCellsAre([
        [3, -3],
        [3, -2],
        [3, -1],
      ]);
    });

    it('should_not_change_original_when_rotated', () => {
      // Given
      const api = new PieceCatalogTestAPI().givenAShape('line-3', LINE_3);

      // When
      api.whenRotatingPiece('line-3', 1);

      // Then
      api.thenOriginalPieceWasNotMutated('line-3');
    });
  });
});
