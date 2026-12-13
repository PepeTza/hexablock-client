import { MergePresenterTestAPI } from '@test/builders/game-presenters/merge-presenter-test-api';
import { DEFAULT_SEED } from '@test/builders/merge-game/merge-game-mother';

describe('MergeGamePresenter', () => {
  let api: MergePresenterTestAPI;

  beforeEach(() => {
    api = new MergePresenterTestAPI();
  });

  it('should_show_the_tiles_counters_and_seed_when_the_game_starts', () => {
    // Given
    api.givenTheSeed(42).givenTheTiles([0, 0, 2], [-1, 0, 4]);

    // When
    api.whenTheGameStarts();

    // Then
    api
      .thenTheBoardHasCells(19)
      .thenTheScreenShows({
        score: 0,
        moveCount: 0,
        targetReached: false,
        canUndo: false,
        isOver: false,
        seed: 42,
      })
      .thenTheTileAt(0, 0, 2)
      .thenTheTileAt(-1, 0, 4);
  });

  it('should_merge_the_tiles_and_allow_undo_when_a_slide_moves_them', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2]);

    // When
    api.whenSlidingEast();

    // Then
    api
      .thenTheAnswersWere(true)
      .thenTheScreenShows({ score: 4, moveCount: 1, canUndo: true })
      .thenTheTileAt(2, 0, 4);
  });

  it('should_say_where_each_tile_travels_when_two_tiles_merge', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2]);

    // When
    api.whenSlidingEast();

    // Then: both tiles end on the merge's cell, so the screen animates each.
    api
      .thenTheTilesTravel(['0,0', '2,0', 2], ['-2,0', '2,0', 2])
      .thenTheLastSlideScored(4)
      .thenTheScreenShows({ score: 4 });
  });

  it('should_name_every_merged_cell_and_add_their_points_when_one_slide_merges_twice', () => {
    // Given
    api.givenTheTiles([-1, 0, 2], [0, 0, 2], [-1, 1, 4], [0, 1, 4]);

    // When
    api.whenSlidingEast();

    // Then: two fusions in one slide are not yet a combo.
    api
      .thenTheAnswersWere(true)
      .thenTheMergedCellsAre(2)
      .thenTheLastSlideScored(12)
      .thenTheScreenShows({ score: 12 })
      .thenTheFeedbackWas({ combo: 0, note: null });
  });

  it('should_count_the_combo_and_sound_from_the_third_fusion_when_slides_keep_merging', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [-1, 0, 2], [0, 0, 4], [1, 0, 8]);

    // When
    api.whenSlidingEast(3);

    // Then: a small combo is counted from the second fusion in a row and
    // sounds from the third.
    api
      .thenTheAnswersWere(true, true, true)
      .thenTheFeedbackWas(
        { combo: 0, note: null },
        { combo: 2, note: null },
        { combo: 3, note: 'combo-piano-3' },
      );
  });

  it.each([
    { value: 32, note: null },
    { value: 64, note: 'combo-piano-1' as const },
  ])(
    'should_play_the_note_$note_when_two_$value_tiles_fuse',
    ({ value, note }) => {
      // Given
      api.givenTheTiles([-1, 0, value], [0, 0, value]);

      // When
      api.whenSlidingEast();

      // Then
      api.thenTheAnswersWere(true).thenTheFeedbackWas({ combo: 0, note });
    },
  );

  it('should_pop_when_a_slide_merges_tiles', () => {
    // Given
    api.givenTheTiles([-1, 0, 2], [0, 0, 2]);

    // When
    api.whenSlidingEast();

    // Then (RF-18)
    api.thenTheLastSlideSounded({
      merge: 'merge-pop',
      combo: null,
      record: null,
    });
  });

  it('should_play_nothing_when_a_slide_only_moves_tiles', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 4]);

    // When
    api.whenSlidingEast();

    // Then
    api.thenTheLastSlideSounded({ merge: null, combo: null, record: null });
  });

  it('should_ignore_the_next_move_when_the_previous_one_is_still_resolving', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2]);

    // When: the screen has not finished showing the first slide.
    api
      .whenSlidingEastBeforeTheResolutionIsShown()
      .whenSlidingEastBeforeTheResolutionIsShown();

    // Then: RN-06, the second slide did not happen.
    api
      .thenTheAnswersWere(true, false)
      .thenTheScreenShows({ moveCount: 1, isResolving: true });
  });

  it('should_accept_the_next_move_when_the_resolution_is_done', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2], [1, 0, 4]);

    // When
    api
      .whenSlidingEastBeforeTheResolutionIsShown()
      .whenTheResolutionIsShown()
      .whenSlidingEastBeforeTheResolutionIsShown();

    // Then
    api
      .thenTheAnswersWere(true, true)
      .thenTheScreenShows({ moveCount: 2, isResolving: true });
  });

  it('should_not_report_the_end_when_the_last_move_is_still_resolving', async () => {
    // Given
    api.givenTheSeed(99).givenOneMoveFromDefeat();

    // When
    api.whenSlidingEastBeforeTheResolutionIsShown();

    // Then: the game ends only once the resolution is shown (RN-06).
    await api.thenNothingFinished().thenTheScreenWasNotToldTheGameEnded();
  });

  it('should_finish_and_tell_the_screen_when_the_game_ends_on_resuming_from_pause', async () => {
    // Given
    api.givenTheSeed(99).givenOneMoveFromDefeat();

    // When: paused in mid-animation, the last move ends the game on resume.
    api
      .whenSlidingEastBeforeTheResolutionIsShown()
      .whenThePlayerPauses()
      .whenThePlayerResumes();

    // Then
    await api
      .thenTheGameFinishedOnceAs({ gameId: 'hexa-merge', reason: 'defeat' })
      .thenTheScreenWasToldTheResultOnce();
  });

  it('should_keep_the_board_when_no_tile_can_slide', () => {
    // Given
    api.givenTheTiles([2, 0, 2]);

    // When
    api.whenSlidingEast();

    // Then
    api
      .thenTheAnswersWere(false)
      .thenTheScreenShows({ moveCount: 0, canUndo: false });
  });

  it('should_leave_the_game_unchanged_when_the_move_command_fails_unexpectedly', () => {
    // Given
    api
      .givenTheTiles([-2, 0, 2], [0, 0, 2])
      .givenTheMoveCommandsFailUnexpectedly();

    // When
    api.whenSlidingEast();

    // Then
    api
      .thenTheAnswersWere(false)
      .thenTheScreenShows({ score: 0, moveCount: 0, canUndo: false })
      .thenTheTileAt(-2, 0, 2)
      .thenTheTileAt(0, 0, 2);
  });

  it('should_restore_the_previous_board_when_the_slide_is_undone', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2]);

    // When
    api.whenSlidingEast().whenUndoing(2);

    // Then: one undo per move, so the second is refused.
    api
      .thenTheAnswersWere(true, true, false)
      .thenTheScreenShows({ score: 0, moveCount: 0, canUndo: false })
      .thenTheTileAt(-2, 0, 2);
  });

  it('should_start_the_combo_again_when_a_slide_is_undone', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [-1, 0, 2], [0, 0, 4], [1, 0, 8]);

    // When
    api.whenSlidingEast(2).whenUndoing().whenSlidingEast();

    // Then: the slide after the undo is the first fusion of a new streak.
    api
      .thenTheAnswersWere(true, true, true, true)
      .thenTheFeedbackWas(
        { combo: 0, note: null },
        { combo: 2, note: null },
        { combo: 0, note: null },
      );
  });

  it('should_announce_the_record_once_when_the_score_beats_the_saved_high_score', () => {
    // Given: the slides score 4, then 8, then 16.
    api
      .givenTheTiles([-2, 0, 2], [-1, 0, 2], [0, 0, 4], [1, 0, 8])
      .givenTheSavedHighScoreIs(4);

    // When
    api.whenSlidingEast(3);

    // Then: 4 only ties the record; 12 beats it; 28 is not announced again.
    api.thenTheRecordWasAnnouncedOn(false, true, false);
  });

  it('should_play_the_record_jingle_with_the_slide_that_beats_the_high_score', () => {
    // Given: the slides score 4, then 8.
    api
      .givenTheTiles([-2, 0, 2], [-1, 0, 2], [0, 0, 4], [1, 0, 8])
      .givenTheSavedHighScoreIs(4);

    // When
    api.whenSlidingEast(2);

    // Then
    api.thenTheLastSlideSounded({
      merge: 'merge-pop',
      combo: null,
      record: 'new-record',
    });
  });

  it('should_finish_once_and_tell_the_screen_when_the_last_slide_leaves_no_move', async () => {
    // Given
    api.givenTheSeed(99).givenOneMoveFromDefeat();

    // When
    api.whenTimePasses(3_500).whenSlidingEast();

    // Then
    await api
      .thenTheAnswersWere(true)
      .thenTheScreenShows({ isOver: true })
      .thenTheGameFinishedOnceAs({
        gameId: 'hexa-merge',
        levelId: null,
        reason: 'defeat',
        score: 0,
        moveCount: 1,
        durationMs: 3_500,
        seed: 99,
      })
      .thenTheScreenWasToldTheResultOnce();
  });

  it('should_play_the_defeat_with_the_result_when_the_last_slide_leaves_no_move', async () => {
    // Given
    api.givenTheSeed(99).givenOneMoveFromDefeat();

    // When
    api.whenSlidingEast();

    // Then (D-26)
    await api.thenTheEndSounded('defeat');
  });

  it('should_end_as_quit_with_the_score_so_far_when_the_player_quits_from_pause', () => {
    // Given
    api.givenTheTiles([-2, 0, 2], [0, 0, 2]);

    // When
    api.whenSlidingEast().whenTimePasses(1_200).whenThePlayerQuitsFromPause();

    // Then (CU-06 A5)
    api.thenTheGameFinishedOnceAs({
      gameId: 'hexa-merge',
      levelId: null,
      reason: 'quit',
      score: 4,
      moveCount: 1,
      durationMs: 1_200,
      seed: DEFAULT_SEED,
    });
  });

  it('should_merge_the_tiles_when_the_board_is_square', () => {
    // Given
    api.givenASquareLine();

    // When
    api.whenSlidingEast();

    // Then: the presenter never assumes hexagons (RNF-14).
    api
      .thenTheAnswersWere(true)
      .thenTheScreenShows({ score: 4 })
      .thenTheTileAt(2, 0, 4);
  });

  it('should_show_the_unsaved_result_and_save_it_on_retry_when_the_first_finish_fails', async () => {
    // Given
    api.givenTheSeed(99).givenOneMoveFromDefeat().givenTheFirstFinishFails();

    // When
    api.whenSlidingEast();
    await api.whenRetryingFinish();

    // Then: the screen first shows the played game unsaved, then saved.
    await api
      .thenTheRetrySucceededAfterAttempts(2)
      .thenTheScreenFirstGotTheUnsavedResult({ reason: 'defeat', seed: 99 });
  });
});
