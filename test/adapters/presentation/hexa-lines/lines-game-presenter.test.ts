import { LinesPresenterTestAPI } from '@test/builders/game-presenters/lines-presenter-test-api';
import { DEFAULT_SEED } from '@test/builders/lines-game/lines-game-mother';

describe.each(['hexagonal', 'two-cell line'] as const)(
  'LinesGamePresenter with a line one cell short on a %s board',
  (geometry) => {
    let api: LinesPresenterTestAPI;

    beforeEach(() => {
      api = new LinesPresenterTestAPI().givenALineOneCellShort(geometry);
    });

    it('should_show_the_line_to_clear_without_changing_the_game_when_the_gap_is_previewed', () => {
      // When
      api.whenPreviewing(0, 'the gap');

      // Then: the screen highlights the line, and the game is left as it was.
      api
        .thenThePreviewIs(true, ['the gap'], 'the line')
        .thenTheGameIsUntouched()
        .thenTheCellIsTaken('the gap', false);
    });

    it('should_clear_the_line_and_forget_its_colors_when_the_gap_is_filled', () => {
      // When
      api.whenPlacing(0, 'the gap');

      // Then: the placed cell and the cleared line both score (RN-09, RN-11).
      api
        .thenTheAnswersWere(true)
        .thenTheCountersAre({ streak: 1, score: 11 })
        .thenTheLastPlacementWas({ combo: 1, streak: 1, points: 11 })
        .thenTheCellIsTaken('the gap', false)
        .thenThePlacedColorOf('the gap', undefined)
        .thenThePlacedColorOf('the near end', undefined);
    });

    it('should_play_the_landing_and_one_note_per_cleared_line_when_the_gap_is_filled', () => {
      // When
      api.whenPlacing(0, 'the gap');

      // Then (RF-18)
      api.thenTheLastPlacementWas({
        sounds: { place: 'move', lines: ['combo-piano-1'], record: null },
      });
    });

    it('should_report_no_combo_and_no_streak_when_the_next_placement_clears_nothing', () => {
      // When: the line was cleared, so the near end is free again.
      api.whenPlacing(0, 'the gap').whenPlacing(1, 'the near end');

      // Then
      api
        .thenTheAnswersWere(true, true)
        .thenTheLastPlacementWas({ combo: 0, streak: 0 });
    });
  },
);

describe('LinesGamePresenter', () => {
  let api: LinesPresenterTestAPI;

  beforeEach(() => {
    api = new LinesPresenterTestAPI();
  });

  it('should_leave_the_game_unchanged_when_the_move_command_fails_unexpectedly', () => {
    // Given
    api.givenOnlyMonominoesAreDealt().givenTheMoveCommandsFailUnexpectedly();

    // When
    api.whenPlacing(1, [0, 0]);

    // Then
    api
      .thenTheAnswersWere(false)
      .thenTheCellIsTaken([0, 0], false)
      .thenTheCountersAre({ score: 0, streak: 0 });
  });

  it('should_keep_the_color_of_each_placed_cell_when_no_line_clears', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPlacing(1, [0, 0]);

    // Then
    api
      .thenTheAnswersWere(true)
      .thenThePlacedColorOf([0, 0], 1)
      .thenThePlacedColorOf([1, 0], undefined)
      .thenTheTrayColorsAre(0, 1, 2)
      .thenTheCountersAre({ score: 1 })
      .thenTheLastPlacementWas({ combo: 0, points: 1 });
  });

  it('should_rotate_tray_colors_and_keep_placed_colors_when_the_tray_refills', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api
      .whenPlacing(0, [0, 0])
      .whenPlacing(1, [1, 0])
      .whenPlacing(2, [2, 0])
      .whenPlacing(0, [0, 1]);

    // Then
    api
      .thenTheAnswersWere(true, true, true, true)
      .thenTheTrayColorsAre(1, 2, 0)
      .thenThePlacedColorOf([0, 0], 0)
      .thenThePlacedColorOf([2, 0], 2)
      .thenThePlacedColorOf([0, 1], 1);
  });

  it('should_announce_the_record_once_when_the_score_beats_the_saved_high_score', () => {
    // Given: every monomino scores one point.
    api.givenOnlyMonominoesAreDealt().givenTheSavedHighScoreIs(1);

    // When
    api.whenPlacing(0, [0, 0]).whenPlacing(1, [1, 0]).whenPlacing(2, [2, 0]);

    // Then: 1 only ties the record; 2 beats it; 3 is not announced again.
    api.thenTheRecordWasAnnouncedOn(false, true, false);
  });

  it('should_play_the_record_jingle_with_the_placement_that_beats_the_high_score', () => {
    // Given
    api.givenOnlyMonominoesAreDealt().givenTheSavedHighScoreIs(1);

    // When
    api.whenPlacing(0, [0, 0]).whenPlacing(1, [1, 0]);

    // Then (RF-18): no line cleared, so no note.
    api.thenTheLastPlacementWas({
      sounds: { place: 'move', lines: [], record: 'new-record' },
    });
  });

  it('should_not_announce_a_record_when_the_high_score_is_unknown', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPlacing(0, [0, 0]).whenPlacing(1, [1, 0]);

    // Then
    api.thenTheRecordWasAnnouncedOn(false, false);
  });

  it('should_refuse_the_preview_when_the_piece_leaves_the_board', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPreviewing(0, [5, 0]);

    // Then
    api.thenThePreviewIs(false, [[5, 0]], 'nothing');
  });

  it('should_preview_no_cells_when_the_tray_slot_does_not_exist', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPreviewing(5, [0, 0]);

    // Then
    api.thenThePreviewIs(false, [], 'nothing');
  });

  it('should_refuse_the_placement_when_the_cell_is_taken', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPlacing(0, [0, 0]).whenPlacing(1, [0, 0]);

    // Then: the first piece keeps the cell.
    api
      .thenTheAnswersWere(true, false)
      .thenThePlacedColorOf([0, 0], 0)
      .thenTheCountersAre({ score: 1 });
  });

  it('should_ignore_the_next_move_when_the_previous_one_is_still_resolving', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When: the screen has not finished showing the first move.
    api
      .whenPlacingBeforeTheResolutionIsShown(0, [0, 0])
      .whenPlacingBeforeTheResolutionIsShown(1, [1, 0]);

    // Then: RN-06, the second piece did not land.
    api
      .thenTheAnswersWere(true, false)
      .thenTheCellIsTaken([1, 0], false)
      .thenTheCountersAre({ score: 1 });
  });

  it('should_accept_the_next_move_when_the_resolution_is_done', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api
      .whenPlacingBeforeTheResolutionIsShown(0, [0, 0])
      .whenTheResolutionIsShown()
      .whenPlacingBeforeTheResolutionIsShown(1, [1, 0]);

    // Then
    api
      .thenTheAnswersWere(true, true)
      .thenTheCellIsTaken([1, 0], true)
      .thenTheCountersAre({ score: 2 });
  });

  // should_not_report_the_end_when_the_last_move_is_still_resolving is not
  // written for Lines: no Mother builds a game one move from defeat.

  it('should_finish_once_and_tell_the_screen_when_no_tray_piece_fits', async () => {
    // Given
    api.givenOnlyPentominoesAreDealt();

    // When
    api.whenTimePasses(6_000).whenPiecesArePlayedUntilNoneFits();

    // Then
    await api
      .thenTheGameFinishedOnceAs({
        gameId: 'hexa-lines',
        levelId: null,
        reason: 'defeat',
        durationMs: 6_000,
        seed: DEFAULT_SEED,
      })
      .thenTheScreenWasToldTheResultOnce();
  });

  it('should_play_the_defeat_with_the_result_when_no_tray_piece_fits', async () => {
    // Given
    api.givenOnlyPentominoesAreDealt();

    // When
    api.whenPiecesArePlayedUntilNoneFits();

    // Then (D-26)
    await api.thenTheEndSounded('defeat');
  });

  it('should_not_tell_the_screen_anything_when_the_game_goes_on', async () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api.whenPlacing(0, [0, 0]);

    // Then
    await api.thenNothingFinished().thenTheScreenWasNotToldTheGameEnded();
  });

  it('should_end_as_quit_with_the_score_so_far_when_the_player_quits_from_pause', () => {
    // Given
    api.givenOnlyMonominoesAreDealt();

    // When
    api
      .whenPlacing(0, [0, 0])
      .whenTimePasses(1_500)
      .whenThePlayerQuitsFromPause();

    // Then (CU-06 A5)
    api.thenTheGameFinishedOnceAs({
      gameId: 'hexa-lines',
      levelId: null,
      reason: 'quit',
      score: 1,
      moveCount: 1,
      durationMs: 1_500,
      seed: DEFAULT_SEED,
    });
  });

  it('should_show_the_unsaved_result_and_save_it_on_retry_when_the_first_finish_fails', async () => {
    // Given
    api.givenOnlyPentominoesAreDealt().givenTheFirstFinishFails();

    // When
    api.whenPiecesArePlayedUntilNoneFits();
    await api.whenRetryingFinish();

    // Then: the screen first shows the played game unsaved, then saved.
    await api
      .thenTheRetrySucceededAfterAttempts(2)
      .thenTheScreenFirstGotTheUnsavedResult({
        reason: 'defeat',
        seed: DEFAULT_SEED,
      });
  });

  it('should_play_the_defeat_only_once_when_the_retry_saves_the_result', async () => {
    // Given
    api.givenOnlyPentominoesAreDealt().givenTheFirstFinishFails();

    // When
    api.whenPiecesArePlayedUntilNoneFits();
    await api.whenRetryingFinish();

    // Then: the saved result arrives silent.
    await api.thenTheEndSounded('defeat', null);
  });
});
