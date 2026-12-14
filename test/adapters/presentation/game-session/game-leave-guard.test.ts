import { GameLeaveGuardTestAPI } from '@test/builders/session-controls/game-leave-guard-test-api';

describe('GameLeaveGuard', () => {
  let api: GameLeaveGuardTestAPI;

  beforeEach(() => {
    api = new GameLeaveGuardTestAPI();
  });

  it('should_prevent_removal_and_show_confirmation_when_leaving_an_active_game', () => {
    // Given
    api.givenAMoveWasPlayed();

    // When
    api.whenNavigatingBack();

    // Then
    api
      .thenRemovalIsPrevented()
      .thenThePromptModeIs('confirm-leave')
      .thenCancelIsAvailable(true)
      .thenTheSessionStatusIs('playing')
      .thenPauseWasCalledTimes(0)
      .thenNoQuitWasRecorded();
  });

  it('should_preserve_playing_state_without_pausing_or_quitting_when_cancelling_leave_from_active_game', () => {
    // Given
    api.givenAMoveWasPlayed().whenRestarting();

    // When
    api.whenCancellingLeave();

    // Then
    api
      .thenThePromptModeIs('hidden')
      .thenRemovalIsPrevented()
      .thenTheSessionStatusIs('playing')
      .thenTheScoreIs(1)
      .thenPauseWasCalledTimes(0)
      .thenNoQuitWasRecorded();
  });

  it('should_show_confirmation_and_return_to_pause_menu_when_cancelling_restart_while_paused', () => {
    // Given
    api.givenAMoveWasPlayed().givenTheGameIsPaused().whenRestarting();

    // When
    api
      .thenThePromptModeIs('confirm-leave')
      .thenCancelIsAvailable(true)
      .whenCancellingLeave();

    // Then
    api
      .thenThePromptModeIs('pause-menu')
      .thenTheSessionStatusIs('paused')
      .thenTheScoreIs(1)
      .thenPauseWasCalledTimes(0)
      .thenNoQuitWasRecorded();
  });

  it('should_pause_quit_and_approve_action_when_confirming_leave_from_active_game', async () => {
    // Given
    api.givenAMoveWasPlayed().whenNavigatingBack();

    // When
    await api.whenConfirmingLeave();

    // Then
    api
      .thenPauseWasCalledTimes(1)
      .thenQuitWasRecorded(1)
      .thenRemovalIsAllowed()
      .thenBackActionIsApproved();
  });

  it('should_quit_without_repausing_and_approve_action_when_confirming_leave_from_paused_game', async () => {
    // Given
    api.givenAMoveWasPlayed().givenTheGameIsPaused().whenRestarting();

    // When
    await api.whenConfirmingLeave();

    // Then
    api
      .thenPauseWasCalledTimes(0)
      .thenQuitWasRecorded(1)
      .thenRemovalIsAllowed()
      .thenRestartActionIsApproved();
  });

  it('should_approve_navigation_to_home_when_quitting_directly_from_pause_menu', async () => {
    // Given
    api.givenAMoveWasPlayed().givenTheGameIsPaused();

    // When
    await api.whenQuittingFromPause();

    // Then
    api
      .thenPauseWasCalledTimes(0)
      .thenQuitWasRecorded(1)
      .thenRemovalIsAllowed()
      .thenHomeNavigationIsApproved();
  });

  it('should_omit_cancel_and_retry_save_when_saving_fails_during_leave_confirmation', async () => {
    // Given
    api
      .givenAMoveWasPlayed()
      .givenNextQuitsFail('save-failed')
      .whenNavigatingBack();

    // When: first confirm fails to save
    await api.whenConfirmingLeave();

    // Then: warning shown, cancel blocked (and ignored if invoked)
    api
      .thenThePromptModeIs('confirm-leave')
      .thenSaveFailedIs(true)
      .thenCancelIsAvailable(false)
      .thenRemovalIsPrevented()
      .whenCancellingLeave()
      .thenThePromptModeIs('confirm-leave')
      .thenPendingActionIsBack();

    // When: retrying succeeds
    await api.whenConfirmingLeave();

    // Then: retrySave flag was forwarded and navigation is approved
    api
      .thenQuitWasRecorded(2)
      .thenTheRetryRequestedSaveOnly()
      .thenSaveFailedIs(false)
      .thenRemovalIsAllowed()
      .thenBackActionIsApproved();
  });

  it('should_allow_leaving_anyway_when_finish_fails_with_left_or_rejection', async () => {
    // Given
    api
      .givenAMoveWasPlayed()
      .givenNextQuitsFail('left', 'reject')
      .whenRestarting();

    // When
    await api.whenConfirmingLeave();

    // Then: Left failure keeps prompt open without cancel
    api
      .thenSaveFailedIs(true)
      .thenCancelIsAvailable(false)
      .thenRemovalIsPrevented();

    // When: retry rejects
    await api.whenConfirmingLeave();

    // Then: rejection also keeps prompt open without cancel
    api
      .thenSaveFailedIs(true)
      .thenCancelIsAvailable(false)
      .thenRemovalIsPrevented();

    // When: player leaves anyway
    api.whenLeavingAnyway();

    // Then
    api.thenRemovalIsAllowed().thenRestartActionIsApproved();
  });

  it('should_set_save_failed_when_pause_fails_unexpectedly_while_confirming_leave', async () => {
    // Given
    api
      .givenAMoveWasPlayed()
      .givenThePauseCommandFailsUnexpectedly()
      .whenNavigatingBack();

    // When
    await api.whenConfirmingLeave();

    // Then
    api
      .thenSaveFailedIs(true)
      .thenCancelIsAvailable(false)
      .thenRemovalIsPrevented()
      .thenNoQuitWasRecorded();
  });

  it('should_clear_save_failed_and_resume_playing_when_resuming_from_pause_menu', async () => {
    // Given
    api
      .givenAMoveWasPlayed()
      .givenTheGameIsPaused()
      .givenNextQuitsFail('save-failed');
    await api.whenQuittingFromPause();
    api.thenSaveFailedIs(true).thenThePromptModeIs('pause-menu');

    // When
    api.whenResumingFromPause();

    // Then
    api
      .thenSaveFailedIs(false)
      .thenThePromptModeIs('hidden')
      .thenTheSessionStatusIs('playing');
  });

  it('should_allow_leaving_without_confirmation_when_the_game_is_finished', () => {
    // Given
    api.givenTheGameIsFinished();

    // When
    api.whenNavigatingBack();

    // Then
    api
      .thenTheSessionStatusIs('finished')
      .thenRemovalIsAllowed()
      .thenThePromptModeIs('hidden')
      .thenNoPendingActionExists();
  });

  it('should_clear_open_confirmation_when_a_resolving_move_finishes_the_game', () => {
    // Given
    api
      .givenAOneCellGame()
      .givenTheLastMoveIsStillResolving()
      .whenNavigatingBack()
      .thenThePromptModeIs('confirm-leave');

    // When
    api.whenTheLastMoveResolves();

    // Then
    api
      .thenTheSessionStatusIs('finished')
      .thenThePromptModeIs('hidden')
      .thenRemovalIsAllowed()
      .thenNoPendingActionExists()
      .thenNoQuitWasRecorded();
  });

  it('should_approve_cleanly_without_save_failed_when_game_finishes_just_before_confirming', async () => {
    // Given
    api
      .givenAOneCellGame()
      .givenTheLastMoveIsStillResolving()
      .whenNavigatingBack();

    // When
    await api.whenTheLastMoveResolvesRightBeforeConfirming();

    // Then
    api
      .thenSaveFailedIs(false)
      .thenRemovalIsAllowed()
      .thenBackActionIsApproved()
      .thenNoQuitWasRecorded();
  });

  it('should_ignore_secondary_leave_requests_while_a_confirmation_is_already_open', () => {
    // Given
    api.givenAMoveWasPlayed().whenNavigatingBack();

    // When
    api.whenRestarting();

    // Then: first pending action is preserved
    api.thenPendingActionIsBack();
  });
});
