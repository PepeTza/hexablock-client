import { DealingGameTestAPI } from '@test/builders/game-session/dealing-game-test-api';
import {
  GameSessionTestAPI,
  type ReachedStatus,
} from '@test/builders/game-session/game-session-test-api';

describe('GameEngine', () => {
  describe('moves', () => {
    it('should_apply_move_and_add_points_when_move_is_valid', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheCellHolds(0, 0, 4)
        .thenTheStateIs({ score: 4, moveCount: 1, placed: 1 });
    });

    it('should_leave_board_and_state_unchanged_when_move_is_invalid', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheyPlaced(0, 0, 4);

      // When
      api.whenPlacing(0, 0, 3);

      // Then
      api
        .thenTheCellHolds(0, 0, 4)
        .thenTheStateIsUnchanged()
        .thenTheLastEventIs('MoveRejected');
    });

    it('should_leave_everything_unchanged_when_rules_throw', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When: a negative number breaks the test variant's rules.
      api.whenPlacing(1, 0, -1);

      // Then
      api
        .thenTheActionFailsWith('broken rule')
        .thenTheCellIsEmpty(1, 0)
        .thenTheStateIs({ score: 0, moveCount: 0, placed: 0 })
        .thenTheStatusIs('playing')
        .thenNoEventIsEmitted();
    });

    it('should_emit_move_applied_and_variant_events_when_move_succeeds', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api.thenTheEventsAre(['GameStarted', 'MoveApplied', 'NumberPlaced']);
    });

    it('should_not_change_anything_when_previewing', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenPreviewing(0, 0, 4);

      // Then
      api
        .thenThePreviewIsAppliedWorth(4)
        .thenTheCellIsEmpty(0, 0)
        .thenTheScoreIs(0)
        .thenTheEventsAre(['GameStarted']);
    });

    it('should_run_two_different_variants_with_the_same_engine', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenTwoVariantsPlayOnTheSameEngine();

      // Then
      api.thenEachVariantFollowedItsOwnRules();
    });

    it('should_change_score_without_modifying_engine_when_scoring_policy_is_swapped', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheScoringPolicy('faceValue');

      // When
      api
        .whenPlacing(0, 0, 4)
        .whenTheSameMoveIsPlayedUnderTheScoring('evenDouble');

      // Then
      api.thenTheScoreIs(4).thenTheSecondGameScores(8);
    });
  });

  describe('listeners', () => {
    it('should_notify_listener_until_it_unsubscribes', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenPausingUnsubscribingAndResuming();

      // Then
      api.thenTheListenerReceived([{ type: 'GamePaused', value: null }]);
    });

    it('should_be_resolving_when_listeners_receive_move_applied', () => {
      // Given
      const api =
        new GameSessionTestAPI().givenAListenerThatRecordsTheStatusOnMoveApplied();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api.thenTheListenerSawTheStatus(['resolving']);
    });

    it('should_reject_a_move_applied_from_a_listener', () => {
      // Given
      const api = new GameSessionTestAPI().givenAListenerThatPlaysOnMoveApplied(
        1,
        0,
        2,
      );

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheMoveCountIs(1)
        .thenTheCellIsEmpty(1, 0)
        .thenTheEventsAre([
          'GameStarted',
          'MoveApplied',
          'NumberPlaced',
          'MoveRejected',
        ]);
    });

    it('should_deliver_typed_events_to_every_listener_when_one_throws', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheScoringPolicy('evenDouble')
        .givenListenerErrorsAreReported()
        .givenAListenerThatThrowsOnEveryEvent()
        .givenAListenerThatRecordsTheEvents();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheListenerReceived([
          { type: 'MoveApplied', value: 8 },
          { type: 'NumberPlaced', value: 4 },
        ])
        .thenTheListenerErrorsReportedAre([
          { message: 'bug on MoveApplied', type: 'MoveApplied', value: 8 },
          { message: 'bug on NumberPlaced', type: 'NumberPlaced', value: 4 },
        ]);
    });

    it('should_finish_the_game_when_a_listener_throws_on_the_winning_move', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenABoardOfRadius(0)
        .givenListenerErrorsAreReported()
        .givenAListenerThatThrowsOnEveryEvent()
        .givenTheyPlacedWithoutFinishingTheResolution(0, 0, 4);

      // When
      api.whenTheResolutionIsDone();

      // Then
      api.thenTheStatusIs('finished').thenTheOutcomeIs('victory');
    });

    it('should_rethrow_the_first_listener_error_after_notifying_everyone_when_no_handler', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenAListenerThatThrowsOnEveryEvent()
        .givenAListenerThatRecordsTheEvents();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheActionFailsWith('bug on MoveApplied')
        .thenTheListenerReceived([
          { type: 'MoveApplied', value: 4 },
          { type: 'NumberPlaced', value: 4 },
        ])
        .thenTheMoveCountIs(1)
        .thenTheStatusIs('resolving');
    });

    it('should_rethrow_the_original_error_when_a_listener_throws_without_handler', () => {
      // Given
      const api =
        new GameSessionTestAPI().givenAListenerThatThrowsItsOwnError();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api.thenTheActionFailsWithTheListenerError();
    });

    it('should_deliver_current_action_events_before_nested_action_events_when_a_listener_triggers_another_action', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenAListenerThatPausesAndRecordsOnMoveApplied()
        .givenAListenerThatRecordsTheEvents();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheActionListenerReceived([
          { type: 'MoveApplied', value: 4 },
          { type: 'NumberPlaced', value: 4 },
          { type: 'GamePaused', value: null },
        ])
        .thenTheListenerReceived([
          { type: 'MoveApplied', value: 4 },
          { type: 'NumberPlaced', value: 4 },
          { type: 'GamePaused', value: null },
        ]);
    });

    it('should_keep_delivering_later_events_when_a_nested_action_listener_throws_without_handler', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenAListenerThatPausesAndRecordsOnMoveApplied()
        .givenAListenerThatThrowsOn('GamePaused')
        .givenAListenerThatRecordsTheEvents();

      // When
      api.whenPlacing(0, 0, 4).whenResuming();

      // Then
      api.thenTheActionFailsWith('bug on GamePaused').thenTheListenerReceived([
        { type: 'MoveApplied', value: 4 },
        { type: 'NumberPlaced', value: 4 },
        { type: 'GamePaused', value: null },
        { type: 'GameResumed', value: null },
      ]);
    });
  });

  describe('move results', () => {
    it('should_return_applied_with_points_when_move_succeeds', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api.thenTheMoveIsApplied(4);
    });

    it('should_return_the_pending_outcome_when_the_move_ends_the_game', () => {
      // Given
      const api = new GameSessionTestAPI().givenABoardOfRadius(0);

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api.thenTheMoveIsApplied(4, 'victory').thenTheStatusIs('resolving');
    });

    it('should_return_rejected_with_the_reason_when_rules_reject', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheyPlaced(0, 0, 4);

      // When
      api.whenPlacing(0, 0, 3);

      // Then
      api.thenTheMoveIsRejectedFor('cell-taken');
    });

    describe.each<ReachedStatus>(['resolving', 'paused', 'finished'])(
      'session %s',
      (status) => {
        it('should_return_the_session_reason_when_previewing_outside_playing', () => {
          // Given
          const api = new GameSessionTestAPI().givenTheSessionIs(status);

          // When
          api.whenPreviewing(0, 0, 4);

          // Then
          api.thenThePreviewIsRejectedFor(status).thenNoEventIsEmitted();
        });

        it('should_return_and_emit_the_session_reason_when_applying_outside_playing', () => {
          // Given
          const api = new GameSessionTestAPI().givenTheSessionIs(status);

          // When
          api.whenPlacing(0, 0, 2);

          // Then
          api
            .thenTheMoveIsRejectedFor(status)
            .thenTheMoveIsAnnouncedAs('MoveRejected', 0, 0, 2, status);
        });
      },
    );
  });

  describe('session states (D-22)', () => {
    it('should_reject_move_when_resolving', () => {
      // Given
      const api =
        new GameSessionTestAPI().givenTheyPlacedWithoutFinishingTheResolution(
          0,
          0,
          4,
        );

      // When
      api.whenPlacing(1, 0, 2);

      // Then
      api
        .thenTheStatusIs('resolving')
        .thenTheCellIsEmpty(1, 0)
        .thenTheLastEventIs('MoveRejected');
    });

    it('should_return_to_playing_when_resolution_done', () => {
      // Given
      const api =
        new GameSessionTestAPI().givenTheyPlacedWithoutFinishingTheResolution(
          0,
          0,
          4,
        );

      // When
      api.whenTheResolutionIsDone();

      // Then
      api.thenTheStatusIs('playing');
    });

    it('should_reject_move_when_paused', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheyPaused();

      // When
      api.whenPlacing(0, 0, 4);

      // Then
      api
        .thenTheStatusIs('paused')
        .thenTheCellIsEmpty(0, 0)
        .thenTheEventsAre(['GameStarted', 'GamePaused', 'MoveRejected']);
    });

    it('should_ignore_resume_when_playing', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenResuming();

      // Then
      api.thenTheStatusIs('playing').thenTheEventsAre(['GameStarted']);
    });

    it('should_return_to_playing_on_resume_when_paused_while_resolving', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheyPlacedWithoutFinishingTheResolution(0, 0, 4)
        .givenTheyPaused();

      // When
      api.whenResuming();

      // Then
      api.thenTheStatusIs('playing');
    });

    it('should_finish_after_resolution_when_rules_report_end', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheSessionIs('resolving');

      // When
      api.whenTheResolutionIsDone();

      // Then
      api
        .thenTheStatusIs('finished')
        .thenTheOutcomeIs('victory')
        .thenTheLastEventIs('GameOver');
    });

    it('should_finish_on_resume_when_paused_during_final_resolution', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheSessionIs('resolving')
        .givenTheyPaused();

      // When
      api.whenResuming();

      // Then
      api.thenTheStatusIs('finished').thenTheGameIsOverWith('victory', 4);
    });

    it('should_keep_the_pending_outcome_when_paused_during_final_resolution', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheSessionIs('resolving');

      // When
      api.whenPausing();

      // Then: decided by the move, not reached yet (D-22).
      api.thenThePendingOutcomeIs('victory').thenTheOutcomeIs(null);
    });

    it('should_reject_move_when_finished', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheSessionIs('finished');

      // When
      api.whenPlacing(0, 0, 2);

      // Then
      api.thenTheStatusIs('finished').thenTheLastEventIs('MoveRejected');
    });

    // The "Ignored" cells of the CU-06 transition table: nothing changes and
    // no event is emitted.
    it.each([
      { action: 'pause', status: 'paused' },
      { action: 'pause', status: 'finished' },
      { action: 'resume', status: 'resolving' },
      { action: 'resume', status: 'finished' },
      { action: 'resolutionDone', status: 'playing' },
      { action: 'resolutionDone', status: 'paused' },
      { action: 'resolutionDone', status: 'finished' },
    ] as const)(
      'should_change_nothing_when_$action_is_called_while_$status',
      ({ action, status }) => {
        // Given
        const api = new GameSessionTestAPI().givenABoardOfRadius(0);
        if (status !== 'playing') api.givenTheSessionIs(status);

        // When
        api.whenCalling(action);

        // Then
        api.thenTheStatusIs(status).thenNoEventIsEmitted();
      },
    );

    it('should_report_null_outcome_until_finished_when_session_state_changes', () => {
      // Given
      const api = new GameSessionTestAPI();

      // When
      api.whenTheWinningMoveIsPlayedThroughAPause();

      // Then: playing, resolving, paused, finished.
      api
        .thenTheOutcomesSeenAre([null, null, null, 'victory'])
        .thenTheStatusIs('finished');
    });
  });

  describe('undo and redo (T20)', () => {
    it('should_restore_board_and_state_and_emit_move_undone_when_undo_is_called', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6);

      // When
      api.whenUndoing();

      // Then
      api
        .thenTheActionIsAccepted()
        .thenTheStatusIs('playing')
        .thenTheCellHolds(0, 0, 4)
        .thenTheCellIsEmpty(1, 0)
        .thenTheStateIs({ score: 4, moveCount: 1, placed: 1 })
        .thenUndoIsAvailable(true)
        .thenRedoIsAvailable(true)
        .thenTheMoveIsAnnouncedAs('MoveUndone', 1, 0, 6);
    });

    it('should_reapply_move_without_revalidating_and_emit_move_redone_when_redo_is_called', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyUndid();

      // When
      api.whenRedoing();

      // Then
      api
        .thenTheActionIsAccepted()
        .thenTheStatusIs('playing')
        .thenTheCellHolds(1, 0, 6)
        .thenTheStateIs({ score: 10, moveCount: 2, placed: 2 })
        .thenRedoIsAvailable(false)
        .thenTheEventsAfterTheActionAre(['MoveRedone'])
        .thenTheMoveIsAnnouncedAs('MoveRedone', 1, 0, 6);
    });

    it('should_clear_redo_history_when_a_new_move_is_applied_after_undo', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyUndid();

      // When
      api.whenPlacing(0, 1, 2).whenTheResolutionIsDone().whenRedoing();

      // Then
      api
        .thenTheActionIsIgnored()
        .thenRedoIsAvailable(false)
        .thenTheStateIs({ score: 6, moveCount: 2, placed: 2 });
    });

    it('should_keep_the_redo_history_when_a_move_is_rejected', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyUndid();

      // When
      api.whenPlacing(0, 0, 9).whenRedoing();

      // Then
      api.thenTheActionIsAccepted().thenTheCellHolds(1, 0, 6);
    });

    it('should_keep_the_redo_history_when_the_rules_throw', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyUndid();

      // When
      api.whenPlacing(1, 0, -1);

      // Then
      api
        .thenTheActionFailsWith('broken rule')
        .thenRedoIsAvailable(true)
        .thenTheCellIsEmpty(1, 0)
        .thenTheStateIs({ score: 4, moveCount: 1, placed: 1 });
    });

    it('should_restore_source_snapshot_so_repeated_move_deals_same_piece_when_undone', () => {
      // Given
      const api = new DealingGameTestAPI()
        .givenARandomPool(['p1', 'p2', 'p3', 'p4', 'p5'], 99)
        .givenOneUndoPerMove()
        .givenTheyPlayed([0, 0], [1, 0]);

      // When
      api.whenUndoingAndReplayingTheLastMove();

      // Then
      api.thenTheUndoTookBackThePieceDealt().thenTheSamePiecesAreDealtAgain();
    });

    it('should_ignore_undo_and_redo_when_nothing_was_played', () => {
      // Given
      const api = new GameSessionTestAPI().givenTheUndoPolicy('unlimited');

      // When
      api.whenUndoingAndRedoing();

      // Then
      api.thenTheActionIsIgnored().thenNoEventIsEmitted();
    });

    it.each<ReachedStatus>(['resolving', 'paused', 'finished'])(
      'should_ignore_undo_and_redo_when_%s',
      (status) => {
        // Given
        const api = new GameSessionTestAPI()
          .givenTheUndoPolicy('unlimited')
          .givenTheSessionIsAfterAMove(status);

        // When
        api.whenUndoingAndRedoing();

        // Then
        api
          .thenTheActionIsIgnored()
          .thenUndoIsAvailable(false)
          .thenNoEventIsEmitted()
          .thenTheStatusIs(status);
      },
    );

    it('should_ignore_a_second_undo_when_the_game_allows_one_undo_per_move', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('singleUndo')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyUndid();

      // When
      api.whenUndoing();

      // Then
      api
        .thenTheActionIsIgnored()
        .thenTheCellHolds(0, 0, 4)
        .thenRedoIsAvailable(false);
    });

    it('should_allow_undo_again_after_a_new_move_when_the_game_allows_one_undo_per_move', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('singleUndo')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyUndid()
        .givenTheyPlaced(1, 0, 6);

      // When
      api.whenUndoing();

      // Then
      api.thenTheActionIsAccepted().thenTheCellIsEmpty(1, 0);
    });

    it('should_unlock_undo_mid_game_when_an_undo_is_granted_to_a_game_without_undo', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6);

      // When
      api.whenGrantingAnUndoAndUndoingUntilRefused();

      // Then
      api
        .thenUndoWasUnavailableBeforeTheGrant()
        .thenTheUndosAcceptedAre(1)
        .thenTheCellIsEmpty(1, 0)
        .thenUndoIsAvailable(false);
    });

    it('should_add_an_extra_undo_when_an_undo_is_granted_to_a_single_undo_game', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('singleUndo')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6);

      // When
      api.whenGrantingAnUndoAndUndoingUntilRefused();

      // Then
      api
        .thenTheUndosAcceptedAre(2)
        .thenTheStateIs({ score: 0, moveCount: 0, placed: 0 });
    });

    it.each([0, -1, 1.5])(
      'should_refuse_to_grant_undo_when_the_grant_is_%p',
      (extra) => {
        // Given
        const api = new GameSessionTestAPI();

        // When
        api.whenGrantingUndos(extra);

        // Then
        api.thenTheGameIsRefusedWith(RangeError);
      },
    );

    it('should_forget_the_oldest_moves_when_the_history_is_deeper_than_its_limit', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy({
          allowancePerMove: Number.POSITIVE_INFINITY,
          allowRedo: false,
          maxDepth: 2,
        })
        .givenTheyPlaced(0, 0, 4)
        .givenTheyPlaced(1, 0, 6)
        .givenTheyPlaced(0, 1, 2)
        .givenTheyUndid()
        .givenTheyUndid();

      // When
      api.whenUndoing();

      // Then
      api.thenTheActionIsIgnored().thenTheCellHolds(0, 0, 4);
    });

    it('should_not_allow_undo_when_the_history_keeps_no_move', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy({
          allowancePerMove: 1,
          allowRedo: false,
          maxDepth: 0,
        })
        .givenTheyPlaced(0, 0, 4);

      // When
      api.whenUndoing();

      // Then
      api.thenTheActionIsIgnored().thenUndoIsAvailable(false);
    });

    it('should_redo_the_board_as_played_when_the_board_was_changed_after_the_move', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheBoardIsChangedAt(1, 0, 99)
        .givenTheyUndid();

      // When
      api.whenRedoing();

      // Then
      api
        .thenTheCellHolds(0, 0, 4)
        .thenTheCellIsEmpty(1, 0)
        .thenTheStateIs({ score: 4, moveCount: 1, placed: 1 });
    });

    it('should_redo_the_board_as_played_when_the_board_was_changed_after_a_redo', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyUndid()
        .givenTheyRedid()
        .givenTheBoardIsChangedAt(1, 0, 99)
        .givenTheyUndid();

      // When
      api.whenRedoing();

      // Then
      api.thenTheCellHolds(0, 0, 4).thenTheCellIsEmpty(1, 0);
    });

    it('should_undo_to_the_board_before_the_move_when_the_board_was_changed_after_an_undo', () => {
      // Given
      const api = new GameSessionTestAPI()
        .givenTheUndoPolicy('unlimited')
        .givenTheyPlaced(0, 0, 4)
        .givenTheyUndid()
        .givenTheBoardIsChangedAt(0, 0, 77)
        .givenTheyRedid();

      // When
      api.whenUndoing();

      // Then
      api
        .thenTheCellIsEmpty(0, 0)
        .thenTheStateIs({ score: 0, moveCount: 0, placed: 0 });
    });

    it.each([
      ['a_negative_undo_allowance', { allowancePerMove: -1, allowRedo: false }],
      [
        'an_undo_allowance_that_is_not_a_number',
        { allowancePerMove: Number.NaN, allowRedo: false },
      ],
      [
        'a_negative_history_depth',
        { allowancePerMove: 0, allowRedo: false, maxDepth: -2 },
      ],
      [
        'a_history_depth_that_is_not_a_number',
        { allowancePerMove: 0, allowRedo: false, maxDepth: Number.NaN },
      ],
    ])('should_refuse_to_start_when_%s', (_condition, undo) => {
      // Given
      const api = new GameSessionTestAPI().givenTheUndoPolicy(undo);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheGameIsRefusedWith(RangeError);
    });
  });
});
