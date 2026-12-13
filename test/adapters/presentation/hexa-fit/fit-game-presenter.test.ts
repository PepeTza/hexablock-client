import type { FitMoveRejectionReason } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import { ENGLISH } from '@adapters/presentation/i18n/messages-en';
import { SPANISH } from '@adapters/presentation/i18n/messages-es';
import {
  FitPresenterTestAPI,
  LEVEL_ID,
} from '@test/builders/game-presenters/fit-presenter-test-api';

describe('FitGamePresenter', () => {
  let api: FitPresenterTestAPI;

  beforeEach(() => {
    api = new FitPresenterTestAPI();
  });

  it.each<{
    paused: boolean;
    reason: FitMoveRejectionReason;
    en: string;
    es: string;
  }>([
    {
      paused: false,
      reason: 'outside-figure',
      en: ENGLISH.fit.moveRejected['outside-figure'],
      es: SPANISH.fit.moveRejected['outside-figure'],
    },
    {
      paused: true,
      reason: 'paused',
      en: ENGLISH.common.moveRejected.paused,
      es: SPANISH.common.moveRejected.paused,
    },
  ])(
    'should_translate_the_rejection_when_the_reason_is_$reason',
    ({ paused, reason, en, es }) => {
      // Given
      api.givenTheFigure('one cell', 'single');
      if (paused) api.givenTheGameIsPaused();

      // When
      api
        .whenPlacing(0, 'outside the figure')
        .whenTheRejectionIsReadInBothLanguages();

      // Then
      api.thenTheMoveIsRefusedWith(reason).thenItReads(en, es);
    },
  );

  it.each<readonly [FitMoveRejectionReason, string, string]>([
    [
      'resolving',
      ENGLISH.common.moveRejected.resolving,
      SPANISH.common.moveRejected.resolving,
    ],
    [
      'paused',
      ENGLISH.common.moveRejected.paused,
      SPANISH.common.moveRejected.paused,
    ],
    [
      'finished',
      ENGLISH.common.moveRejected.finished,
      SPANISH.common.moveRejected.finished,
    ],
    [
      'piece-not-pending',
      ENGLISH.fit.moveRejected['piece-not-pending'],
      SPANISH.fit.moveRejected['piece-not-pending'],
    ],
    [
      'piece-unavailable',
      ENGLISH.fit.moveRejected['piece-unavailable'],
      SPANISH.fit.moveRejected['piece-unavailable'],
    ],
    [
      'invalid-rotation',
      ENGLISH.fit.moveRejected['invalid-rotation'],
      SPANISH.fit.moveRejected['invalid-rotation'],
    ],
    [
      'same-position',
      ENGLISH.fit.moveRejected['same-position'],
      SPANISH.fit.moveRejected['same-position'],
    ],
    [
      'outside-figure',
      ENGLISH.fit.moveRejected['outside-figure'],
      SPANISH.fit.moveRejected['outside-figure'],
    ],
    [
      'overlaps-piece',
      ENGLISH.fit.moveRejected['overlaps-piece'],
      SPANISH.fit.moveRejected['overlaps-piece'],
    ],
  ])(
    'should_resolve_english_and_spanish_text_when_the_fit_code_is_%s',
    (reason, english, spanish) => {
      // When
      api.whenTheReasonIsTranslated(reason);

      // Then
      api.thenItReads(english, spanish);
    },
  );

  it('should_show_the_placed_piece_and_allow_undo_when_a_piece_is_placed', () => {
    // When
    api.whenPlacing(0, 'first cell');

    // Then
    api
      .thenTheMoveIsAccepted()
      .thenTheTrayHolds(1, 2)
      .thenThePlacedPiecesAre([0, 'first cell'])
      .thenTheCellShows('first cell', 0)
      .thenTheCellShows('second cell', undefined)
      .thenTheScreenShows({ moveCount: 1, canUndo: true, canRedo: false });
  });

  it('should_ignore_the_next_move_when_the_previous_one_is_still_resolving', () => {
    // When: the screen has not finished showing the first move.
    api
      .whenPlacingBeforeTheResolutionIsShown(0, 'first cell')
      .whenPlacingBeforeTheResolutionIsShown(1, 'second cell');

    // Then: RN-06
    api
      .thenTheMoveIsRefusedWith('resolving')
      .thenThePlacedPiecesAre([0, 'first cell']);
  });

  it('should_accept_the_next_move_when_the_resolution_is_done', () => {
    // When
    api
      .whenPlacingBeforeTheResolutionIsShown(0, 'first cell')
      .whenTheResolutionIsShown()
      .whenPlacingBeforeTheResolutionIsShown(1, 'second cell');

    // Then
    api
      .thenTheMoveIsAccepted()
      .thenThePlacedPiecesAre([0, 'first cell'], [1, 'second cell']);
  });

  it('should_leave_the_game_unchanged_when_the_move_command_fails_unexpectedly', () => {
    // Given
    api.givenTheMoveCommandsFailUnexpectedly();

    // When
    api.whenPlacing(0, 'first cell');

    // Then
    api
      .thenTheMoveIsRefusedWith('unexpected')
      .thenTheTrayHolds(0, 1, 2)
      .thenThePlacedPiecesAre()
      .thenTheScreenShows({ moveCount: 0, canUndo: false });
  });

  it('should_translate_the_failure_when_the_move_command_fails_unexpectedly', () => {
    // Given
    api.givenTheMoveCommandsFailUnexpectedly();

    // When
    api.whenPlacing(0, 'first cell').whenTheRejectionIsReadInBothLanguages();

    // Then
    api.thenItReads(ENGLISH.common.unexpected, SPANISH.common.unexpected);
  });

  it('should_preview_the_cells_and_whether_they_fit_when_a_piece_is_dragged', () => {
    // When
    api.whenDragging(0, 'first cell').whenDragging(0, 'outside the figure');

    // Then: nothing was placed while dragging.
    api
      .thenThePreviewsWere(
        [true, ['first cell']],
        [false, ['outside the figure']],
      )
      .thenTheTrayHolds(0, 1, 2);
  });

  it('should_move_a_placed_piece_when_it_is_placed_again', () => {
    // When
    api.whenPlacing(0, 'first cell').whenPlacing(0, 'second cell');

    // Then
    api
      .thenTheMoveIsAccepted()
      .thenThePlacedPiecesAre([0, 'second cell'])
      .thenTheTrayHolds(1, 2)
      .thenTheCellShows('first cell', undefined)
      .thenTheScreenShows({ moveCount: 2 });
  });

  it('should_turn_the_piece_in_the_tray_when_it_is_rotated', () => {
    // Given
    api.givenTheFigure('the pair footprint and its turn', 'pair');

    // When
    api.whenRotating(0);

    // Then
    api.thenTheMoveIsAccepted().thenTheTrayPieceIsTurned(0, 1);
  });

  it('should_return_the_piece_to_the_tray_when_it_is_removed', () => {
    // When
    api.whenPlacing(0, 'first cell').whenRemoving(0);

    // Then
    api
      .thenTheMoveIsAccepted()
      .thenTheTrayHolds(0, 1, 2)
      .thenThePlacedPiecesAre()
      .thenTheCellShows('first cell', undefined);
  });

  it('should_play_the_landing_when_a_piece_is_placed_or_moved_and_the_move_sound_when_it_is_removed', () => {
    // When
    api
      .whenPlacing(0, 'first cell')
      .whenPlacing(0, 'second cell')
      .whenRemoving(0);

    // Then (RF-18)
    api.thenTheMovesSounded('fit-place', 'fit-place', 'move');
  });

  it('should_play_nothing_when_a_piece_is_rotated', () => {
    // Given
    api.givenTheFigure('the pair footprint and its turn', 'pair');

    // When
    api.whenRotating(0);

    // Then
    api.thenTheMovesSounded(null);
  });

  it('should_play_nothing_when_the_placement_is_refused', () => {
    // When
    api.whenPlacing(0, 'outside the figure');

    // Then
    api.thenTheMovesSounded();
  });

  it('should_keep_counting_the_time_when_a_move_is_undone', async () => {
    // Given
    api.givenTheFigure('two cells', 'single', 'single');

    // When
    api
      .whenPlacing(0, 'first cell')
      .whenTimePasses(2_000)
      .whenUndoing()
      .whenTimePasses(1_000);

    // Then: the piece is back in the tray and the clock never went back.
    await api
      .thenTheTrayHolds(0, 1)
      .thenThePlacedPiecesAre()
      .thenTheElapsedTimeIs(3_000)
      .thenNothingFinished()
      .thenTheScreenWasNotToldTheGameEnded();
  });

  it('should_play_the_move_again_when_it_is_redone', () => {
    // When
    api.whenPlacing(0, 'first cell').whenUndoing().whenRedoing();

    // Then
    api
      .thenThePlacedPiecesAre([0, 'first cell'])
      .thenTheTrayHolds(1, 2)
      .thenTheScreenShows({ canUndo: true, canRedo: false });
  });

  it('should_end_as_quit_with_the_level_when_the_player_quits_from_pause', () => {
    // When
    api
      .whenPlacing(0, 'first cell')
      .whenTimePasses(2_500)
      .whenThePlayerQuitsFromPause();

    // Then (CU-06 A5: a level not completed is a quit)
    api.thenTheGameFinishedOnceAs({
      gameId: 'hexa-fit',
      levelId: LEVEL_ID,
      reason: 'quit',
      moveCount: 1,
      durationMs: 2_500,
    });
  });

  it('should_finish_once_with_the_time_frozen_and_tell_the_screen_when_the_level_is_won', async () => {
    // Given
    api.givenTheFigure('two cells', 'single', 'single');

    // When
    api
      .whenPlacing(0, 'first cell')
      .whenTimePasses(2_000)
      .whenPlacing(1, 'second cell')
      .whenTimePasses(5_000);

    // Then: the score is 1000 minus 2 a second played (RN-18), with no
    // extra moves.
    await api
      .thenTheElapsedTimeIs(2_000)
      .thenTheGameFinishedOnceAs({
        gameId: 'hexa-fit',
        levelId: LEVEL_ID,
        reason: 'victory',
        score: 996,
        moveCount: 2,
        durationMs: 2_000,
        seed: null,
      })
      .thenTheScreenWasToldTheResultOnce();
  });

  it('should_play_no_end_sound_when_a_level_is_won', async () => {
    // Given
    api.givenTheFigure('one cell', 'single');

    // When
    api.whenPlacing(0, 'first cell');

    // Then (D-26): only a defeat has a sound.
    await api.thenTheEndSounded(null);
  });

  it('should_leave_the_paused_time_out_of_the_score_when_a_level_is_paused', () => {
    // Given
    api.givenTheFigure('one cell', 'single');

    // When
    api
      .whenTimePasses(3_000)
      .whenThePlayerPauses()
      .whenTimePasses(120_000)
      .whenThePlayerResumes()
      .whenTimePasses(2_000)
      .whenPlacing(0, 'first cell');

    // Then (RN-07: the clock stops while paused)
    api.thenTheGameFinishedOnceAs({ reason: 'victory', durationMs: 5_000 });
  });

  it('should_show_the_unsaved_result_and_save_it_on_retry_when_the_first_finish_fails', async () => {
    // Given
    api.givenTheFigure('one cell', 'single').givenTheFirstFinishFails();

    // When
    api.whenPlacing(0, 'first cell');
    await api.whenRetryingFinish();

    // Then: the screen first shows the played game unsaved, then saved.
    await api
      .thenTheRetrySucceededAfterAttempts(2)
      .thenTheScreenFirstGotTheUnsavedResult({ reason: 'victory', seed: null });
  });
});
