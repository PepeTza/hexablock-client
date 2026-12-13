import { LinesGameTestAPI } from '@test/builders/lines-game/lines-game-test-api';
import { LinesPositionTestAPI } from '@test/builders/lines-game/lines-position-test-api';
import { LinesScoringTestAPI } from '@test/builders/lines-game/lines-scoring-test-api';
import { LinesVariantFactoryTestAPI } from '@test/builders/lines-game/lines-variant-factory-test-api';

describe('Hexa Lines game session', () => {
  describe('starting a game', () => {
    it('should_deal_a_full_tray_on_an_empty_board_when_a_game_starts', () => {
      // Given
      const api = new LinesGameTestAPI().givenTheSeed(0);

      // When
      api.whenTheGameStarts();

      // Then
      api
        .thenTheGameKeepsItsSeed(0)
        .thenTheBoardHasCells(61)
        .thenTheBoardIsEmpty()
        .thenTheTrayIsFull(3);
    });

    it('should_keep_the_configured_board_and_tray_size_when_the_tray_refills', () => {
      // Given
      const api = new LinesGameTestAPI()
        .givenABoardOfRadius(1)
        .givenATrayOf(2)
        .givenOnlyMonominoesAreDealt();

      // When
      api.whenTheseAreTheNextPlacements([0, 0, 0], [1, 1, 0]);

      // Then
      api
        .thenTheBoardHasCells(7)
        .thenTheCellIsOccupied(0, 0)
        .thenTheMovesPlayedAre(2)
        .thenTheTrayIsFull(2);
    });

    it('should_use_the_explicit_figure_when_a_board_radius_is_also_supplied', () => {
      // Given
      const api = new LinesGameTestAPI()
        .givenTheBoardFigure([
          [0, 0],
          [1, 0],
        ])
        .givenABoardOfRadius(4);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheBoardIsTheFigure([
        [0, 0],
        [1, 0],
      ]);
    });

    it('should_refuse_to_start_when_the_tray_cannot_hold_a_piece', () => {
      // Given
      const api = new LinesGameTestAPI().givenATrayOf(0);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheStartIsRefusedWith(RangeError);
    });
  });

  describe('dealing pieces (D-07)', () => {
    it('should_deal_every_rotation_and_larger_shapes_when_a_large_tray_is_dealt', () => {
      // Given
      const api = new LinesGameTestAPI().givenATrayOf(24);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenEveryRotationIsDealt().thenSomePieceIsLargerThanOneCell();
    });

    it('should_deal_only_dominoes_in_several_rotations_when_the_domino_dominates_the_deal', () => {
      // Given
      const api = new LinesGameTestAPI()
        .givenATrayOf(12)
        .givenTheDominoDominatesTheDeal();

      // When
      api.whenTheGameStarts();

      // Then
      api
        .thenEveryDealtPieceIsADomino()
        .thenTheShapeIsDealtInSeveralRotations();
    });

    it.each([
      [
        'a_zero_weight',
        (api: LinesGameTestAPI) => api.givenTheDominoWeighsZero(),
      ],
      [
        'a_shape_outside_the_catalog',
        (api: LinesGameTestAPI) => api.givenAShapeOutsideTheCatalogIsWeighted(),
      ],
    ] as const)(
      'should_refuse_to_start_when_the_shape_weights_have_%s',
      (_case, given) => {
        // Given
        const api = given(new LinesGameTestAPI());

        // When
        api.whenTheGameStarts();

        // Then
        api.thenTheStartIsRefusedWith(RangeError);
      },
    );
  });

  describe('placing a piece (RN-02, RN-08)', () => {
    it('should_refill_the_tray_only_when_every_slot_is_used_in_any_order', () => {
      // Given
      const api = new LinesGameTestAPI().givenOnlyMonominoesAreDealt();

      // When
      api.whenTheseAreTheNextPlacements([2, 0, 0], [0, 1, 0], [1, 2, 0]);

      // Then
      api
        .thenTheTrayAfterEachPlacementWas(
          ['piece', 'piece', 'empty'],
          ['empty', 'piece', 'empty'],
        )
        .thenTheUnusedSlotsKeptTheirPieces()
        .thenTheTrayIsTheNextDeal()
        .thenTheMovesPlayedAre(3)
        .thenTheScoreIs(3);
    });

    it.each([
      [
        'the_slot_was_already_used',
        (api: LinesGameTestAPI) =>
          api.givenOnlyMonominoesAreDealt().givenTheSlotWasPlayedAt(0, 0, 0),
        [0, 1, 0],
        'empty-slot',
      ],
      [
        'the_slot_does_not_exist',
        (api: LinesGameTestAPI) => api.givenOnlyMonominoesAreDealt(),
        [3, 1, 0],
        'empty-slot',
      ],
      [
        'the_cell_is_taken',
        (api: LinesGameTestAPI) =>
          api.givenOnlyMonominoesAreDealt().givenTheSlotWasPlayedAt(0, 0, 0),
        [1, 0, 0],
        'piece-does-not-fit',
      ],
      [
        'the_cell_is_outside_the_board',
        (api: LinesGameTestAPI) => api.givenOnlyMonominoesAreDealt(),
        [1, 5, 0],
        'piece-does-not-fit',
      ],
      [
        'the_piece_overhangs_the_edge',
        (api: LinesGameTestAPI) => api.givenOnlyDominoesAreDealt(),
        [0, 0, -4],
        'piece-does-not-fit',
      ],
    ] as const)(
      'should_keep_the_tray_and_board_when_%s',
      (_case, given, [slot, q, r], reason) => {
        // Given
        const api = given(new LinesGameTestAPI());

        // When
        api.whenTheSlotIsPlayedAt(slot, q, r);

        // Then
        api.thenThePlacementIsRejectedBecause(reason).thenNothingChanged();
      },
    );

    it('should_place_the_piece_in_its_dealt_rotation_when_the_whole_piece_fits', () => {
      // Given
      const api = new LinesGameTestAPI().givenOnlyDominoesAreDealt();

      // When
      api.whenTheSlotIsPlayedAt(0, 0, 0);

      // Then
      api
        .thenThePlacementIsApplied()
        .thenTheOccupiedCellsAre([
          [0, 0],
          [1, -1],
        ])
        .thenTheScoreIs(2);
    });

    it('should_keep_the_deal_reproducible_when_a_refill_is_previewed', () => {
      // Given
      const api = new LinesGameTestAPI()
        .givenOnlyMonominoesAreDealt()
        .givenTheSlotWasPlayedAt(0, 0, 0)
        .givenTheSlotWasPlayedAt(2, 1, 0);

      // When
      api.whenThePlacementIsPreviewedBeforeBeingPlayed(1, 2, 0);

      // Then
      api
        .thenThePreviewIsApplied()
        .thenThePreviewLeftTheGameUntouched()
        .thenTheRefillIsTheSameAsWithoutPreview();
    });
  });

  describe('clearing lines (RN-09)', () => {
    it.each(['Q', 'R', 'S'] as const)(
      'should_clear_the_whole_line_when_a_piece_completes_it_along_axis_%s',
      (axis) => {
        // Given
        const api = new LinesPositionTestAPI().givenTheLineRunsAlongAxis(axis);

        // When
        api.whenAPieceFillsTheGap();

        // Then: one cell placed, one line at streak 1: 1 + 10.
        api
          .thenTheLinesAreEmpty()
          .thenOneEventNamesEachClearedCellOnce()
          .thenTheEventListsTheCellsInLineOrder()
          .thenTheStreakIs(1)
          .thenTheScoreIs(11);
      },
    );

    it('should_clear_shared_cells_once_when_three_lines_cross', () => {
      // Given
      const api = new LinesPositionTestAPI().givenThreeLinesCrossAtTheGap();

      // When
      api.whenAPieceFillsTheGap();

      // Then: one cell placed, 3 lines at streak 1: 1 + 10 × 3².
      api
        .thenTheLinesAreEmpty()
        .thenOneEventNamesEachClearedCellOnce(3)
        .thenTheCellsOutsideTheLinesAreStillTaken()
        .thenTheScoreIs(91);
    });

    it('should_grow_the_streak_when_consecutive_placements_clear_lines', () => {
      // Given
      const api = new LinesPositionTestAPI().givenAStreakOf(1);

      // When
      api.whenAPieceFillsTheGap();

      // Then: streak 2 multiplies the line bonus by 1.5: 1 + 10 × 1.5.
      api.thenTheStreakIs(2).thenTheScoreIs(16);
    });
  });

  describe('resolving a placement (RN-09, RN-10)', () => {
    it('should_report_the_cleared_lines_and_the_grown_streak_when_a_clear_follows_another', () => {
      // Given
      const api = new LinesPositionTestAPI().givenAStreakOf(1);

      // When
      api.whenAPieceFillsTheGap();

      // Then
      api.thenThePlacementsResolved([1, 2]);
    });

    it('should_report_every_crossing_line_when_one_piece_clears_three', () => {
      // Given
      const api = new LinesPositionTestAPI().givenThreeLinesCrossAtTheGap();

      // When
      api.whenAPieceFillsTheGap();

      // Then
      api.thenThePlacementsResolved([3, 1]);
    });

    it('should_report_no_combo_and_a_reset_streak_when_a_placement_clears_nothing', () => {
      // Given
      const api = new LinesPositionTestAPI().givenAStreakOf(2);

      // When
      api.whenAPieceFillsTheGapAndAnotherIsPlayedOnTheLine();

      // Then
      api.thenThePlacementsResolved([1, 3], [0, 0]);
    });
  });

  describe('end of the game', () => {
    it('should_finish_in_defeat_when_no_tray_piece_fits', () => {
      // Given
      const api = new LinesGameTestAPI().givenOnlyPentominoesAreDealt();

      // When
      api.whenPiecesArePlayedUntilNoneFits();

      // Then
      api.thenTheGameEndsInDefeat();
    });
  });
});

describe.each(['hexagonal', 'two-cell line'] as const)(
  'Hexa Lines clearing on a %s board',
  (geometry) => {
    let api: LinesPositionTestAPI;

    beforeEach(() => {
      api = new LinesPositionTestAPI(geometry);
    });

    it('should_empty_the_line_and_name_its_cells_when_a_piece_completes_it', () => {
      // Given: the line is full but for its last cell.

      // When
      api.whenAPieceFillsTheGap();

      // Then: one cell placed, one line at streak 1: 1 + 10.
      api
        .thenEveryPlacementIsApplied()
        .thenTheLinesAreEmpty()
        .thenOneEventNamesEachClearedCellOnce()
        .thenTheEventListsTheCellsInLineOrder()
        .thenTheStreakIs(1)
        .thenTheScoreIs(11);
    });

    it('should_announce_the_clear_when_the_completing_piece_is_previewed', () => {
      // Given: the line is full but for its last cell.

      // When
      api.whenAPieceFillingTheGapIsPreviewedThenPlayed();

      // Then
      api.thenThePreviewAnnouncedThePlay().thenTheLinesAreEmpty();
    });

    it('should_reset_the_streak_when_the_line_still_has_a_gap', () => {
      // Given: the line is full but for its last cell.

      // When
      api.whenAPieceFillsTheGapAndAnotherIsPlayedOnTheLine();

      // Then
      api
        .thenEveryPlacementIsApplied()
        .thenTheSecondPieceStaysOnTheLine()
        .thenOnlyTheFirstPlacementClearsALine()
        .thenTheStreakIs(0)
        .thenTheScoreIs(12);
    });
  },
);

describe('LinesScoringPolicy (D-08)', () => {
  it.each([
    { cellsPlaced: 4, linesCleared: 0, streak: 0, expected: 4 },
    { cellsPlaced: 4, linesCleared: 1, streak: 1, expected: 14 },
    { cellsPlaced: 4, linesCleared: 2, streak: 1, expected: 44 },
    { cellsPlaced: 4, linesCleared: 1, streak: 3, expected: 24 },
    { cellsPlaced: 4, linesCleared: 2, streak: 2, expected: 64 },
    { cellsPlaced: 4, linesCleared: 1, streak: 6, expected: 39 },
  ])(
    'should_award_$expected_points_when_clearing_$linesCleared_lines_at_streak_$streak',
    ({ cellsPlaced, linesCleared, streak, expected }) => {
      // Given
      const api = new LinesScoringTestAPI();

      // When
      api.whenAPlacementIsScored(cellsPlaced, linesCleared, streak);

      // Then
      api.thenThePointsAre(expected);
    },
  );

  it('should_use_the_configured_points_when_the_policy_overrides_the_defaults', () => {
    // Given
    const api = new LinesScoringTestAPI().givenThePointsPerCellAndPerLine(
      2,
      12,
    );

    // When
    api.whenAPlacementIsScored(4, 1, 2);

    // Then
    api.thenThePointsAre(26);
  });

  it('should_change_the_score_when_a_configured_streak_bonus_is_passed', () => {
    // Given: streak 3 with default bonus (0.5) would earn 4 + 10 * 1 * 2 = 24;
    // with streakBonus = 1 it earns 4 + 10 * 1 * (1 + 1 * 2) = 34.
    const api = new LinesScoringTestAPI().givenTheStreakBonus(1);

    // When
    api.whenAPlacementIsScored(4, 1, 3);

    // Then
    api.thenThePointsAre(34);
  });
});

describe('LinesVariantFactory', () => {
  it('should_create_a_seeded_session_when_the_factory_starts_a_game', () => {
    // Given
    const api = new LinesVariantFactoryTestAPI();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenItIsASeededEndlessVariant().thenASessionIsDealtAndListened();
  });

  it('should_refuse_to_start_when_no_seed_is_given', () => {
    // Given
    const api = new LinesVariantFactoryTestAPI().givenNoSeed();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheStartIsRefusedWith(RangeError);
  });

  it('should_report_listener_errors_without_throwing_when_on_listener_error_is_provided', () => {
    // Given
    const api =
      new LinesVariantFactoryTestAPI().givenAThrowingListenerWithAnErrorHandler();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheListenerErrorIsReportedWithoutThrowing('GameStarted');
  });

  it('should_record_a_new_high_score_when_the_score_beats_it', () => {
    // Given
    const api = new LinesVariantFactoryTestAPI().givenAHighScoreOf(256);

    // When
    api.whenAGameEndsWithAScoreOf(512);

    // Then
    api
      .thenItIsANewRecord()
      .thenTheHighScoreBecomes(512)
      .thenTheScoreIsSubmitted()
      .thenItEarnsNoStarsAndUnlocksNoLevel();
  });

  it('should_keep_the_progress_when_the_score_only_ties_it', () => {
    // Given
    const api = new LinesVariantFactoryTestAPI().givenAHighScoreOf(256);

    // When
    api.whenAGameEndsWithAScoreOf(256);

    // Then
    api.thenItIsNotANewRecord().thenTheProgressIsUnchanged();
  });

  it('should_submit_no_score_when_the_game_scores_nothing', () => {
    // Given
    const api = new LinesVariantFactoryTestAPI();

    // When
    api.whenAGameEndsWithAScoreOf(0);

    // Then
    api.thenNoScoreIsSubmitted();
  });
});
