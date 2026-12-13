import type { SortMoveRejectionReason } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { ENGLISH } from '@adapters/presentation/i18n/messages-en';
import { SPANISH } from '@adapters/presentation/i18n/messages-es';
import {
  LEVEL_ID,
  SortPresenterTestAPI,
} from '@test/builders/game-presenters/sort-presenter-test-api';
import type { SortCell } from '@test/builders/sort-game/sort-game-mother';

describe('SortGamePresenter', () => {
  let api: SortPresenterTestAPI;

  beforeEach(() => {
    api = new SortPresenterTestAPI();
  });

  it.each<{
    paused: boolean;
    target: SortCell;
    reason: SortMoveRejectionReason;
    en: string;
    es: string;
  }>([
    {
      paused: false,
      target: 'east',
      reason: 'cell-taken',
      en: ENGLISH.sort.moveRejected['cell-taken'],
      es: SPANISH.sort.moveRejected['cell-taken'],
    },
    {
      paused: false,
      target: 'off the board',
      reason: 'off-board',
      en: ENGLISH.sort.moveRejected['off-board'],
      es: SPANISH.sort.moveRejected['off-board'],
    },
    {
      paused: true,
      target: 'east',
      reason: 'paused',
      en: ENGLISH.common.moveRejected.paused,
      es: SPANISH.common.moveRejected.paused,
    },
  ])(
    'should_translate_the_rejection_when_the_reason_is_$reason',
    ({ paused, target, reason, en, es }) => {
      // Given
      api.givenAStackOn('east', 'two of another colour');
      if (paused) api.givenTheGameIsPaused();

      // When
      api.whenPlacingOn(target).whenTheRejectionIsReadInBothLanguages();

      // Then
      api
        .thenThePlacementIsRejectedWith(reason, en)
        .thenTheMoveIsRefusedWith(reason)
        .thenItReads(en, es);
    },
  );

  it.each<readonly [SortMoveRejectionReason, string, string]>([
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
      'off-board',
      ENGLISH.sort.moveRejected['off-board'],
      SPANISH.sort.moveRejected['off-board'],
    ],
    [
      'cell-taken',
      ENGLISH.sort.moveRejected['cell-taken'],
      SPANISH.sort.moveRejected['cell-taken'],
    ],
  ])(
    'should_resolve_english_and_spanish_text_when_the_sort_code_is_%s',
    (reason, english, spanish) => {
      // When
      api.whenTheReasonIsTranslated(reason);

      // Then
      api.thenItReads(english, spanish);
    },
  );

  it('should_lock_input_when_a_placement_is_resolving', () => {
    // Given
    api.givenAStackOn('east', 'matching');

    // When
    api.whenPlacingOn('centre', 'far west');

    // Then: the cascade is being shown, so the next placement is ignored
    // (RN-06).
    api
      .thenThePlacementsWere('placed', 'rejected')
      .thenTheMoveIsRefusedWith('resolving')
      .thenTheScreenShows({ isResolving: true, moveCount: 1 });
  });

  it('should_unlock_input_when_the_cascade_was_shown', () => {
    // Given
    api.givenAStackOn('east', 'matching');

    // When
    api
      .whenPlacingOn('centre')
      .whenTheCascadeWasShown()
      .whenPlacingOn('far west');

    // Then
    api
      .thenThePlacementsWere('placed', 'placed')
      .thenTheScreenShows({ moveCount: 2 });
  });

  it('should_show_the_top_run_when_a_stack_has_two_colours', () => {
    // Given: two blues under seven reds, far from any placement.
    api.givenAStackOn('far west', [1, 1, 0, 0, 0, 0, 0, 0, 0]);

    // When
    api.whenTheGameStarts();

    // Then: the seven reds the goal counts (RN-23), not all nine chips.
    api.thenTheTopRunOn('far west', 7);
  });

  it('should_start_with_the_placed_stack_and_end_on_the_kept_board_when_a_placement_merges', () => {
    // Given
    api.givenAStackOn('east', 'matching');

    // When
    api.whenPlacingOn('centre');

    // Then: first the placed stack, at least one merge, and the last step
    // is the board the session kept.
    api
      .thenTheCascadeHasAtLeastSteps(2)
      .thenTheFirstStepShowsTheTrayOn('centre')
      .thenTheLastStepIsTheBoardKept();
  });

  it('should_say_which_chips_move_where_when_a_placement_merges', () => {
    // Given: east shows one chip of the tray's colour; the placed stack wins
    // the tie as the resolving cell (RN-22), so east's chip moves to it.
    api.givenAStackOn('east', 'matching');

    // When
    api.whenPlacingOn('centre');

    // Then: the placement itself moves nothing; the merge says where its
    // chips come from and go to, so the screen can animate them.
    api
      .thenTheFirstStepShowsTheTrayOn('centre')
      .thenTheTrayColourMoves('east', 'centre', 1)
      .thenThePlacementCompletedGoals(0);
  });

  it('should_show_the_tower_cleared_after_its_chips_move_when_a_placement_completes_a_goal', () => {
    // Given: east is one run short of a goal in the tray's colour.
    api.givenAStackOn('east', 'tower for the tray');

    // When
    api.whenPlacingOn('centre');

    // Then: the tray's whole run moves onto the tower, then the tower is
    // cleared as a step of its own, so the screen can show both (RN-23).
    api
      .thenTheTrayRunMovesAt(1, 'centre', 'east')
      .thenTheGoalIsClearedAt(2, 'east')
      .thenThePlacementCompletedGoals(1);
  });

  it('should_click_low_for_a_single_chip_and_play_only_the_landing_when_a_placement_merges', () => {
    // Given
    api.givenAStackOn('east', 'matching');

    // When
    api.whenPlacingOn('centre');

    // Then (RF-18)
    api
      .thenTheTransferAtClicked(1, { chip: 0, sound: 'sort-chip-low' })
      .thenThePlacementSounded({ place: 'move', goals: [] });
  });

  it('should_play_one_note_per_goal_when_a_placement_completes_a_goal', () => {
    // Given
    api.givenAStackOn('east', 'tower for the tray');

    // When
    api.whenPlacingOn('centre');

    // Then (RF-18)
    api.thenThePlacementSounded({ place: 'move', goals: ['combo-piano-1'] });
  });

  it('should_reject_the_placement_with_its_reason_when_the_cell_is_taken', () => {
    // Given
    api.givenAStackOn('east', 'two of another colour');

    // When
    api.whenPlacingOn('east');

    // Then: the screen gets the session's reason, nothing changed and input
    // is still accepted (RN-20).
    api
      .thenThePlacementIsRejectedWith(
        'cell-taken',
        'That cell already holds a stack.',
      )
      .thenTheScreenShows({ isResolving: false, moveCount: 0 });
  });

  it('should_leave_the_game_unchanged_when_the_move_command_fails_unexpectedly', () => {
    // Given
    api.givenTheMoveCommandsFailUnexpectedly();

    // When
    api.whenPlacingOn('centre');

    // Then: the screen is told the placement did not happen and input stays open.
    api
      .thenThePlacementIsRejectedWith('unexpected', ENGLISH.common.unexpected)
      .thenTheScreenShows({ isResolving: false, moveCount: 0 });
  });

  it('should_finish_once_with_the_level_and_tell_the_screen_when_the_game_is_over', async () => {
    // Given: one goal wins, and the tray's run completes the tower.
    api.givenTheGoalTarget(1).givenAStackOn('east', 'tower for the tray');

    // When
    api.whenPlacingOn('centre').whenTheCascadeWasShown();

    // Then: the game is finished exactly once, for its level.
    await api
      .thenTheScreenShows({ isOver: true })
      .thenTheGameFinishedOnceAs({
        gameId: 'hexa-sort',
        levelId: LEVEL_ID,
        reason: 'victory',
        moveCount: 1,
      })
      .thenTheScreenWasToldTheResultOnce();
  });

  it('should_not_report_the_end_when_the_last_cascade_is_still_shown', async () => {
    // Given
    api.givenTheGoalTarget(1).givenAStackOn('east', 'tower for the tray');

    // When
    api.whenPlacingOn('centre');

    // Then: the game ends only once the cascade was shown (RN-06).
    await api.thenNothingFinished().thenTheScreenWasNotToldTheGameEnded();
  });

  it('should_end_as_quit_with_the_level_when_the_player_quits_from_pause', () => {
    // Given
    api.givenAStackOn('east', 'matching');

    // When
    api
      .whenPlacingOn('centre')
      .whenTheCascadeWasShown()
      .whenTimePasses(4_000)
      .whenThePlayerQuitsFromPause();

    // Then (CU-06 A5)
    api.thenTheGameFinishedOnceAs({
      gameId: 'hexa-sort',
      levelId: LEVEL_ID,
      reason: 'quit',
      moveCount: 1,
      durationMs: 4_000,
    });
  });

  it('should_place_the_stack_when_the_board_is_square', () => {
    // Given
    api.givenTheSquareGrid();

    // When
    api.whenPlacingOn('centre');

    // Then: the presenter never assumes hexagons; with no neighbour of its
    // colour the placed stack stays where it was placed.
    api
      .thenTheCascadeHasSteps(1)
      .thenOnlyTheseHoldStacks('centre')
      .thenTheLastStepIsTheBoardKept();
  });

  it('should_show_the_unsaved_result_and_save_it_on_retry_when_the_first_finish_fails', async () => {
    // Given
    api
      .givenTheGoalTarget(1)
      .givenAStackOn('east', 'tower for the tray')
      .givenTheFirstFinishFails();

    // When
    api.whenPlacingOn('centre').whenTheCascadeWasShown();
    await api.whenRetryingFinish();

    // Then: the screen first shows the played game unsaved, then saved.
    await api
      .thenTheRetrySucceededAfterAttempts(2)
      .thenTheScreenFirstGotTheUnsavedResult({ reason: 'victory' });
  });
});
