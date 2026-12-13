import { FitGameTestAPI } from '@test/builders/fit-game/fit-game-test-api';
import type { FitGeometry } from '@test/builders/fit-game/fit-game-mother';
import { FitLevelValidatorTestAPI } from '@test/builders/fit-game/fit-level-validator-test-api';
import { FitScoringTestAPI } from '@test/builders/fit-game/fit-scoring-test-api';
import { FitVariantFactoryTestAPI } from '@test/builders/fit-game/fit-variant-factory-test-api';

describe('Hexa Fit session', () => {
  let api: FitGameTestAPI;

  beforeEach(() => {
    api = new FitGameTestAPI();
  });

  describe.each<FitGeometry>(['hexagonal', 'two-cell line'])(
    'ending the level on the %s board',
    (geometry) => {
      beforeEach(() => {
        api.givenTheGeometry(geometry);
      });

      it('should_win_when_the_last_piece_completes_the_figure', () => {
        // Given
        api
          .givenTheFigure('two cells')
          .givenTheTray('single', 'single')
          .givenPlaced('second piece', 'first cell');

        // When
        api.whenPlacing('first piece', 'second cell');

        // Then
        api
          .thenTheMoveCompletesTheFigure()
          .thenTheGameIsWon()
          .thenTheCellHolds('first cell', 'second piece')
          .thenTheCellHolds('second cell', 'first piece')
          .thenTheTrayHolds()
          .thenTheMovesPlayedAre(2);
      });

      it('should_keep_playing_when_all_pieces_are_used_but_a_gap_remains', () => {
        // Given
        api.givenTheFigure('two cells').givenTheTray('single');

        // When
        api.whenPlacing('first piece', 'first cell');

        // Then
        api
          .thenTheMoveLeavesTheFigureOpen()
          .thenTheGameIsStillPlaying()
          .thenTheCellIsEmpty('second cell');
      });

      it('should_keep_playing_when_the_figure_is_full_but_a_piece_is_pending', () => {
        // Given
        api.givenTheFigure('one cell').givenTheTray('single', 'single');

        // When
        api.whenPlacing('first piece', 'first cell');

        // Then
        api
          .thenTheMoveLeavesTheFigureOpen()
          .thenTheGameIsStillPlaying()
          .thenTheTrayHolds('second piece');
      });
    },
  );

  it('should_count_one_move_when_relocating_a_piece_to_a_free_cell', () => {
    // Given
    api.givenPlaced('first piece', 'first cell');

    // When
    api.whenRelocating('first piece', 'second cell');

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellIsEmpty('first cell')
      .thenTheCellHolds('second cell', 'first piece')
      .thenTheMovesPlayedAre(2);
  });

  it('should_keep_the_original_footprint_when_an_invalid_relocation_overlaps_another_piece', () => {
    // Given
    api
      .givenPlaced('first piece', 'first cell')
      .givenPlaced('second piece', 'third cell');

    // When
    api.whenRelocating('first piece', 'third cell');

    // Then
    api
      .thenTheMoveIsRejectedBecause('overlaps-piece')
      .thenNothingChanged()
      .thenTheMovesPlayedAre(2);
  });

  it('should_free_the_cells_without_counting_a_move_when_removing_a_piece', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenRemoving('first piece');

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellIsEmpty('first cell')
      .thenTheTrayHolds('first piece', 'second piece')
      .thenTheMovesPlayedAre(1);
  });

  it('should_restore_a_removed_piece_when_undoing_the_removal', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell')
      .givenRemoved('first piece');

    // When
    api.whenUndoing();

    // Then
    api.thenEveryUndoIsAccepted().thenTheCellHolds('first cell', 'first piece');
  });

  it('should_rotate_a_placed_piece_without_counting_a_move_when_its_new_cells_fit', () => {
    // Given
    api
      .givenTheFigure('the pair footprint and its turn')
      .givenTheTray('pair', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenRotating('first piece', 1);

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellHolds('first cell', 'first piece')
      .thenTheCellHolds('third cell', 'first piece')
      .thenTheCellIsEmpty('second cell')
      .thenTheMovesPlayedAre(1);
  });

  it('should_keep_the_original_orientation_when_a_rotation_leaves_the_figure', () => {
    // Given
    api
      .givenTheFigure('the pair footprint')
      .givenTheTray('pair', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenRotating('first piece', 1);

    // Then
    api
      .thenTheMoveIsRejectedBecause('outside-figure')
      .thenNothingChanged()
      .thenTheCellHolds('second cell', 'first piece');
  });

  it('should_place_the_rotated_catalog_piece_when_its_cells_fit_at_the_anchor', () => {
    // Given
    api.givenTheFigure('the turned pair footprint').givenTheTray('turned pair');

    // When
    api.whenPlacing('first piece', 'first cell');

    // Then
    api
      .thenTheMoveCompletesTheFigure()
      .thenTheCellHolds('first cell', 'first piece')
      .thenTheCellHolds('second cell', 'first piece');
  });

  it('should_leave_the_game_untouched_when_previewing_a_turned_placement', () => {
    // Given
    api.givenTheFigure('the turned pair footprint').givenTheTray('pair');

    // When
    api.whenPreviewing('first piece', 'first cell', 1);

    // Then
    api.thenThePreviewIsApplied().thenTheGameIsUntouched();
  });

  it('should_place_the_turned_piece_and_count_a_move_when_it_fits', () => {
    // Given
    api.givenTheFigure('the turned pair footprint').givenTheTray('pair');

    // When
    api.whenPlacing('first piece', 'first cell', 1);

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellHolds('second cell', 'first piece')
      .thenTheMovesPlayedAre(1);
  });

  it('should_reject_the_preview_when_the_turned_piece_overhangs_the_figure', () => {
    // Given
    api.givenTheFigure('the pair footprint').givenTheTray('pair');

    // When
    api.whenPreviewing('first piece', 'first cell', 1);

    // Then
    api.thenThePreviewIsRejected().thenTheGameIsUntouched();
  });

  it('should_keep_piece_and_move_count_when_the_rotation_overhangs_the_figure', () => {
    // Given
    api.givenTheFigure('the pair footprint').givenTheTray('pair');

    // When
    api.whenPlacing('first piece', 'first cell', 1);

    // Then
    api
      .thenTheMoveIsRejectedBecause('outside-figure')
      .thenThePieceKeepsItsOrientation('first piece')
      .thenTheGameIsUntouched();
  });

  it('should_reject_atomically_when_only_part_of_a_piece_is_inside_the_figure', () => {
    // Given
    api.givenTheFigure('two cells').givenTheTray('pair');

    // When
    api.whenPlacing('first piece', 'first cell');

    // Then
    api.thenTheMoveIsRejectedBecause('outside-figure').thenNothingChanged();
  });

  it('should_reject_atomically_when_a_piece_overlaps_an_occupied_cell', () => {
    // Given
    api
      .givenTheFigure('a corner of three')
      .givenTheTray('single', 'pair')
      .givenPlaced('first piece', 'third cell');

    // When
    api.whenPlacing('second piece', 'first cell');

    // Then
    api.thenTheMoveIsRejectedBecause('overlaps-piece').thenNothingChanged();
  });

  it.each([
    ['already on the board', 'first piece'],
    ['missing from the tray', 'a missing piece'],
  ] as const)('should_reject_when_the_piece_is_%s', (_case, piece) => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenPlacing(piece, 'second cell');

    // Then
    api
      .thenTheMoveIsRejectedBecause('piece-not-pending')
      .thenTheCellIsEmpty('second cell')
      .thenTheTrayHolds('second piece');
  });

  it('should_reject_when_moving_a_piece_that_is_still_in_the_tray', () => {
    // Given
    api.givenTheFigure('two cells').givenTheTray('single', 'single');

    // When
    api.whenRelocating('first piece', 'first cell');

    // Then
    api.thenTheMoveIsRejectedBecause('piece-unavailable').thenNothingChanged();
  });

  it('should_reject_when_the_rotation_is_not_a_whole_number_of_steps', () => {
    // Given
    api.givenTheFigure('the turned pair footprint').givenTheTray('pair');

    // When
    api.whenPlacing('first piece', 'first cell', 0.5);

    // Then
    api.thenTheMoveIsRejectedBecause('invalid-rotation').thenNothingChanged();
  });

  it('should_reject_when_relocating_a_piece_to_where_it_already_is', () => {
    // Given
    api.givenPlaced('first piece', 'first cell');

    // When
    api.whenRelocating('first piece', 'first cell');

    // Then
    api.thenTheMoveIsRejectedBecause('same-position').thenNothingChanged();
  });

  it('should_leave_the_board_and_tray_untouched_when_previewing_a_placement', () => {
    // Given
    api.givenTheFigure('one cell').givenTheTray('single');

    // When
    api.whenPreviewing('first piece', 'first cell');

    // Then
    api.thenThePreviewWins().thenTheGameIsUntouched();
  });

  it('should_restore_board_tray_and_moves_when_undoing_two_placements', () => {
    // Given
    api
      .givenPlaced('first piece', 'second cell')
      .givenPlaced('second piece', 'third cell');

    // When
    api.whenUndoing(2);

    // Then
    api.thenEveryUndoIsAccepted().thenTheGameIsUntouched();
  });

  it('should_replay_the_placement_when_redoing', () => {
    // Given
    api
      .givenPlaced('first piece', 'second cell')
      .givenPlaced('second piece', 'third cell')
      .givenUndone(2);

    // When
    api.whenRedoing();

    // Then
    api
      .thenTheRedoIsAccepted()
      .thenTheCellHolds('second cell', 'first piece')
      .thenTheMovesPlayedAre(1);
  });

  it('should_forget_the_redo_when_a_new_move_is_played', () => {
    // Given
    api
      .givenPlaced('first piece', 'second cell')
      .givenPlaced('second piece', 'third cell')
      .givenUndone(1);

    // When
    api.whenPlacing('third piece', 'first cell');

    // Then
    api.thenTheMoveIsApplied().thenNothingIsLeftToRedo();
  });

  it('should_score_the_completed_level_by_moves_and_time_when_summarizing_the_victory', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell')
      .givenRelocated('first piece', 'second cell')
      .givenPlaced('second piece', 'first cell');

    // When
    api.whenTheVictoryIsSummarizedAfter(12);

    // Then
    api.thenTheSummaryIsAVictoryScoring(956, 3);
  });

  it('should_summarize_no_victory_when_the_figure_is_not_complete', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenTheVictoryIsSummarizedAfter(12);

    // Then
    api.thenThereIsNoVictorySummary();
  });

  it('should_score_the_quit_as_a_victory_when_the_last_move_completed_the_figure', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell')
      .givenPlacedWhileItsResolutionPlays('second piece', 'second cell');

    // When
    api.whenTheGameIsQuitAfter(12);

    // Then
    api.thenTheSummaryIsAVictoryScoring(976, 2);
  });

  it('should_keep_the_score_when_quitting_an_unfinished_level', () => {
    // Given
    api
      .givenTheFigure('two cells')
      .givenTheTray('single', 'single')
      .givenPlaced('first piece', 'first cell');

    // When
    api.whenTheGameIsQuitAfter(12);

    // Then
    api.thenTheSummaryIsAQuitScoring(0, 1);
  });
});

describe('Hexa Fit scoring', () => {
  it.each([
    [4, 4, 0, 1000],
    [6, 4, 80_999, 800],
    [104, 4, 200_000, 100],
  ])(
    'should_score_moves_and_whole_seconds_when_a_level_is_completed',
    (moves, pieces, durationMs, points) => {
      // Given
      const api = new FitScoringTestAPI();

      // When
      api.whenALevelIsCompleted(moves, pieces, durationMs);

      // Then
      api.thenTheScoreIs(points);
    },
  );

  it.each([
    [6, 4, 12_000, 380],
    [100, 4, 12_000, 70],
  ])(
    'should_apply_the_configured_score_economy_when_the_rules_change',
    (moves, pieces, durationMs, points) => {
      // Given
      const api = new FitScoringTestAPI().givenTheScoreEconomy({
        baseScore: 500,
        minScore: 70,
        moveCost: 30,
        secondCost: 5,
      });

      // When
      api.whenALevelIsCompleted(moves, pieces, durationMs);

      // Then
      api.thenTheScoreIs(points);
    },
  );

  it.each([
    [599, 1],
    [600, 2],
    [799, 2],
    [800, 3],
  ])(
    'should_award_stars_when_the_score_reaches_a_level_threshold',
    (score, stars) => {
      // Given
      const api = new FitScoringTestAPI();

      // When
      api.whenTheLevelIsWonWithAScoreOf(score);

      // Then
      api
        .thenTheStarsAre(stars)
        .thenTheLevelIsSavedWith(score, stars)
        .thenTheNextLevelIsUnlocked()
        .thenTheSavedProgressIsNotMutated();
    },
  );

  it('should_keep_the_best_record_when_a_repeat_scores_lower', () => {
    // Given
    const api = new FitScoringTestAPI().givenARecordOf(900, 3);

    // When
    api.whenTheLevelIsWonWithAScoreOf(600);

    // Then
    api
      .thenTheProgressIsUnchanged()
      .thenItIsNotANewRecord()
      .thenTheStarsAre(2)
      .thenNoLevelIsUnlocked()
      .thenTheNextLevelIsOffered();
  });

  it('should_keep_the_best_score_when_a_repeat_earns_more_stars_than_the_record', () => {
    // Given
    const api = new FitScoringTestAPI().givenARecordOf(900, 1);

    // When
    api.whenTheLevelIsWonWithAScoreOf(600);

    // Then
    api
      .thenTheLevelIsSavedWith(900, 2)
      .thenItIsNotANewRecord()
      .thenTheSavedProgressIsNotMutated();
  });

  it('should_save_no_stars_when_the_player_quits', () => {
    // Given
    const api = new FitScoringTestAPI();

    // When
    api.whenTheLevelIsQuit();

    // Then
    api
      .thenTheProgressIsUnchanged()
      .thenItEarnsNoStars()
      .thenNoScoreIsSubmitted();
  });
});

describe('FitLevelValidator', () => {
  let api: FitLevelValidatorTestAPI;

  beforeEach(() => {
    api = new FitLevelValidatorTestAPI();
  });

  it.each([
    [
      'spec',
      (given: FitLevelValidatorTestAPI) => given.givenAnUnknownSpecField(),
    ],
    [
      'spec.figure[0]',
      (given: FitLevelValidatorTestAPI) =>
        given.givenACellWithAThirdCoordinate(),
    ],
    [
      'spec.starThresholds',
      (given: FitLevelValidatorTestAPI) => given.givenAThirdStarThreshold(),
    ],
  ])('should_report %s when it contains unknown fields', (field, given) => {
    // Given
    given(api);

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames(field);
  });

  it.each([
    [
      'gameId',
      (given: FitLevelValidatorTestAPI) => given.givenAnotherVariant(),
    ],
    [
      'schemaVersion',
      (given: FitLevelValidatorTestAPI) => given.givenAnotherSchemaVersion(),
    ],
    [
      'spec.figure',
      (given: FitLevelValidatorTestAPI) => given.givenAFigureThatIsNotAList(),
    ],
    [
      'spec.pieces[0]',
      (given: FitLevelValidatorTestAPI) =>
        given.givenAPieceThatIsNotACatalogId(),
    ],
    [
      'spec.pieces[0]',
      (given: FitLevelValidatorTestAPI) =>
        given.givenAPieceMissingFromTheCatalog(),
    ],
  ])(
    'should_report %s when the level is not a Fit v1 level',
    (field, given) => {
      // Given
      given(api);

      // When
      api.whenTheLevelIsValidated();

      // Then
      api.thenTheRefusalNames(field);
    },
  );

  it('should_return_a_solution_when_the_catalog_covers_the_figure', () => {
    // Given
    api.givenAFigureOnlyATurnedPieceCovers();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheSolutionCoversTheFigure();
  });

  it('should_read_typed_figure_pieces_and_thresholds_when_spec_is_valid', () => {
    // When
    api.whenTheSpecIsRead();

    // Then
    api.thenTheReadingMatchesTheLevel();
  });

  it('should_report_the_piece_field_when_the_areas_differ', () => {
    // Given
    api.givenMorePieceAreaThanFigure();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames('spec.pieces');
  });

  it('should_report_the_figure_when_two_cells_are_disconnected', () => {
    // Given
    api.givenTwoCellsThatDoNotTouch();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames('spec.figure');
  });

  it('should_report_the_figure_when_no_exact_cover_exists', () => {
    // Given
    api.givenAFigureNoPieceCanCover();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames('spec.figure');
  });

  it.each([null, undefined, [], 'invalid', 42])(
    'should_report_spec_when_spec_is_not_a_plain_object (%p)',
    (rawSpec) => {
      // Given
      api.givenTheSpecIs(rawSpec);

      // When
      api.whenTheSpecIsValidated();

      // Then
      api.thenTheRefusalNames('spec');
    },
  );

  it('should_report_the_figure_when_cells_repeat', () => {
    // Given
    api.givenACellTwice();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheRefusalNames('spec.figure');
  });

  it('should_allow_repeated_piece_ids_when_they_cover_the_figure', () => {
    // Given
    api.givenTwoCopiesOfTheSamePiece();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheSolutionCoversTheFigure();
  });

  it.each([
    [0, 100],
    [600, 600],
    [600, 500],
    [1.5, 850],
  ])(
    'should_report_star_thresholds_when_values_are_invalid (%p, %p)',
    (twoStars, threeStars) => {
      // Given
      api.givenTheStarThresholds(twoStars, threeStars);

      // When
      api.whenTheLevelIsValidated();

      // Then
      api.thenTheRefusalNames('spec.starThresholds');
    },
  );

  it('should_find_a_cover_when_the_geometry_catalog_and_parser_are_injected', () => {
    // Given
    api.givenTheTwoCellLineGeometry();

    // When
    api.whenTheLevelIsValidated();

    // Then
    api.thenTheSolutionCoversTheFigure();
  });
});

describe('FitVariantFactory', () => {
  let api: FitVariantFactoryTestAPI;

  beforeEach(() => {
    api = new FitVariantFactoryTestAPI();
  });

  it('should_be_a_level_based_variant_without_seed_when_created', () => {
    // When
    api.whenTheFactoryIsCreated();

    // Then
    api.thenItIsALevelVariantWithoutSeed();
  });

  it('should_start_engine_with_level_figure_and_pieces_when_spec_is_valid', () => {
    // When
    api.whenTheLevelStarts(2);

    // Then
    api.thenTheGameIsTheLevel();
  });

  it('should_report_listener_errors_without_throwing_when_on_listener_error_is_provided', () => {
    // Given
    api.givenTheBundledLevels(1).givenAThrowingListenerWithAnErrorHandler();

    // When
    api.whenTheLevelStarts(1);

    // Then
    api.thenTheListenerErrorIsReportedWithoutThrowing('GameStarted');
  });

  it('should_reject_the_level_when_it_has_no_pieces', () => {
    // Given
    api.givenTheLevelHasNoPieces();

    // When
    api.whenTheLevelStarts(1);

    // Then
    api
      .thenTheStartIsRefusedWith(RangeError)
      .thenTheRefusalNamesTheLevelAndTheField('spec.pieces');
  });

  it.each([
    [499, 1],
    [500, 2],
    [800, 3],
  ])('should_award_%p_stars_when_score_is_%p', (score, stars) => {
    // Given
    api.givenTheBundledLevels(1);

    // When
    api.whenTheLevelIsWonWithAScoreOf(score);

    // Then
    api.thenTheStarsAre(stars);
  });

  it('should_unlock_next_level_by_order_when_level_completed_first_time', () => {
    // Given
    api.givenTheBundledLevels(3, 1, 2);

    // When
    api.whenEachLevelIsWonInOrder(900);

    // Then
    api.thenTheUnlockedOrdersAre([2, 3, null]);
  });

  it('should_not_reunlock_next_level_when_level_is_replayed', () => {
    // Given
    api.givenTheBundledLevels(1, 2).givenARecordOn(1, 600, 2);

    // When
    api.whenTheLevelIsWonWithAScoreOf(900);

    // Then
    api.thenNoLevelIsUnlocked().thenItIsANewRecord().thenTheStarsAre(3);
  });

  it('should_evaluate_rewards_for_downloaded_level_when_not_in_bundled_list', () => {
    // Given
    api.givenTheBundledLevels(1).givenADownloadedLevelWithThresholds(400, 750);

    // When
    api.whenTheDownloadedLevelIsWonWithAScoreOf(750);

    // Then
    api.thenTheStarsAre(3).thenNoLevelIsUnlocked();
  });

  it('should_refuse_to_evaluate_when_the_level_was_never_read', () => {
    // Given
    api.givenTheBundledLevels(1);

    // When
    api.whenALevelThatWasNeverReadIsWon();

    // Then
    api.thenTheEvaluationIsRefusedWith(RangeError);
  });

  it('should_validate_fit_demo_level_spec_when_checked_with_hex_validator', () => {
    // When
    api.whenTheDemoLevelIsChecked();

    // Then
    api.thenTheDemoLevelIsValidWithThreeCells();
  });
});
