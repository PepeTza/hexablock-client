import { SortCascadeTestAPI } from '@test/builders/sort-game/sort-cascade-test-api';
import type { SortGeometry } from '@test/builders/sort-game/sort-game-mother';
import { SortGameTestAPI } from '@test/builders/sort-game/sort-game-test-api';
import { SortScoringTestAPI } from '@test/builders/sort-game/sort-scoring-test-api';

describe('Hexa Sort session', () => {
  let api: SortGameTestAPI;

  beforeEach(() => {
    api = new SortGameTestAPI();
  });

  describe.each<[SortGeometry, number, number]>([
    ['hexagonal', 19, 6],
    ['square', 9, 4],
  ])('on the %s board', (geometry, cells, neighbours) => {
    beforeEach(() => {
      api.givenTheGeometry(geometry);
    });

    it('should_start_on_the_level_board_with_one_stack_in_the_tray', () => {
      // When
      api.whenTheGameStarts();

      // Then
      api
        .thenTheBoardHas(cells)
        .thenTheCentreHasNeighbours(neighbours)
        .thenTheGameIsFresh();
    });

    it('should_reject_a_move_when_the_cell_is_occupied', () => {
      // Given
      api.givenTheStack('centre', [3]);

      // When
      api.whenPlacing('centre');

      // Then
      api
        .thenTheMoveIsRejectedBecause('cell-taken')
        .thenTheStackIs('centre', [3])
        .thenNothingChanged();
    });

    it('should_reject_a_move_when_the_cell_is_blocked', () => {
      // Given
      api.givenBlocked('centre');

      // When
      api.whenPlacing('centre');

      // Then
      api
        .thenTheMoveIsRejectedBecause('off-board')
        .thenTheBoardHas(cells - 1)
        .thenNothingChanged();
    });

    it('should_move_the_matching_top_onto_the_placed_stack_when_a_neighbour_matches', () => {
      // Given
      api.givenTheStack('east', 'matching');

      // When
      api.whenPlacing('centre');

      // Then
      api
        .thenTheMoveIsApplied()
        .thenTheCellHoldsTheTrayPlusOneChipOfItsTop('centre')
        .thenTheCellHoldsChipsOfTheOtherColour('east', 1);
    });
  });

  it('should_reject_a_move_when_the_cell_is_off_the_board', () => {
    // When
    api.whenPlacing('off the board');

    // Then
    api.thenTheMoveIsRejectedBecause('off-board').thenNothingChanged();
  });

  it('should_build_a_bigger_board_when_the_setup_sets_the_radius', () => {
    // Given
    api.givenTheRadius(3);

    // When
    api.whenTheGameStarts();

    // Then
    api.thenTheBoardHas(37);
  });

  it('should_hold_the_level_initial_stacks_when_the_game_starts', () => {
    // Given
    api.givenTheStack('east', [0, 1, 1]);

    // When
    api.whenTheGameStarts();

    // Then
    api.thenTheStackIs('east', [0, 1, 1]);
  });

  it('should_place_the_tray_stack_and_draw_the_next_one_when_the_cell_is_empty', () => {
    // When
    api.whenPlacing('centre');

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellHoldsTheTray('centre')
      .thenTheNextTrayIsDealt()
      .thenTheMovesPlayedAre(1);
  });

  it('should_run_the_cascade_when_the_placed_stack_matches_a_neighbour', () => {
    // Given
    api
      .givenTheStack('east', 'matching')
      .givenTheStack('far east', 'two of another colour');

    // When
    api.whenPlacing('centre');

    // Then
    api
      .thenTheMoveIsApplied()
      .thenTheCellHoldsTheTrayPlusOneChipOfItsTop('centre')
      .thenTheCellIsEmpty('east')
      .thenTheCellHoldsChipsOfTheOtherColour('far east', 3);
  });

  it('should_play_the_same_game_when_the_seed_is_the_same', () => {
    // Given
    api.givenTheSeed(21);

    // When
    api.whenTheSameMovesArePlayedTwice(
      'centre',
      'east',
      'far east',
      'south-east',
    );

    // Then
    api.thenBothGamesMatch();
  });

  it('should_count_the_goal_and_score_its_chips_when_a_tower_completes', () => {
    // Given
    api.givenTheStack('east', 'tower for the tray');

    // When
    api.whenPlacing('centre');

    // Then
    api
      .thenOnlyTheTrayRestAndTheTowerBaseAreLeft('centre', 'east')
      .thenTheGoalsAre(1)
      .thenTheScoreIsTheTowerAndTheTrayRun();
  });

  it('should_add_up_the_goals_when_each_move_completes_one', () => {
    // Given
    api
      .givenTheStack('east', 'tower for the tray')
      .givenTheStack('far south-west', 'tower for the next tray')
      .givenPlaced('centre');

    // When
    api.whenPlacing('far west');

    // Then
    api.thenTheCellIsEmpty('far south-west').thenTheGoalsAre(2);
  });

  it('should_leave_the_board_and_tray_untouched_when_previewing_a_placement', () => {
    // Given
    api.givenTheStack('east', 'matching');

    // When
    api.whenPreviewing('centre');

    // Then
    api.thenThePreviewIsApplied().thenNothingChanged();
  });

  it('should_end_on_the_final_board_when_the_cascade_is_replayed', () => {
    // Given
    api.givenTheStack('east', 'matching').givenTheStack('west', 'matching');

    // When
    api.whenPlacing('centre');

    // Then
    api.thenTheReplayEndsOnTheBoard();
  });

  describe('end of the game (RN-24)', () => {
    it('should_win_when_a_cascade_reaches_the_goal_target', () => {
      // Given
      api.givenTheGoalTarget(1).givenTheStack('east', 'tower for the tray');

      // When
      api.whenPlacing('centre');

      // Then
      api.thenTheMoveEndsTheGameIn('victory').thenTheGameEndsIn('victory');
    });

    it('should_win_when_one_cascade_passes_the_goal_target', () => {
      // Given
      api
        .givenATwoColourTray()
        .givenTheGoalTarget(1)
        .givenTheStack('east', 'tower for the tray')
        .givenTheStack('west', 'tower for the rest of the tray');

      // When
      api.whenPlacing('centre');

      // Then
      api.thenTheGoalsAre(2).thenTheGameEndsIn('victory');
    });

    it('should_keep_playing_when_goals_are_below_the_target', () => {
      // Given
      api.givenTheGoalTarget(2).givenTheStack('east', 'tower for the tray');

      // When
      api.whenPlacing('centre');

      // Then
      api
        .thenTheGoalsAre(1)
        .thenTheMoveKeepsTheGameGoing()
        .thenTheGameIsStillPlaying();
    });

    it('should_lose_when_the_board_is_full_after_the_cascade', () => {
      // Given
      api.givenEveryCellFilledBut('centre');

      // When
      api.whenPlacing('centre');

      // Then
      api.thenTheMoveEndsTheGameIn('defeat').thenTheGameEndsIn('defeat');
    });

    it('should_reject_moves_when_the_game_is_lost', () => {
      // Given
      api.givenEveryCellFilledBut('centre').givenPlaced('centre');

      // When
      api.whenPlacing('east');

      // Then
      api.thenTheMoveIsRejectedBecause('finished');
    });

    it('should_keep_playing_when_the_cascade_frees_the_last_filled_cell', () => {
      // Given
      api
        .givenEveryCellFilledBut('centre', 'east')
        .givenTheStack('east', 'tower for the tray');

      // When
      api.whenPlacing('centre');

      // Then
      api
        .thenTheCellIsEmpty('east')
        .thenTheMoveKeepsTheGameGoing()
        .thenTheGameIsStillPlaying();
    });

    it('should_not_count_blocked_cells_as_empty_when_the_board_fills', () => {
      // Given
      api
        .givenBlocked('far east')
        .givenEveryCellFilledBut('centre', 'far east');

      // When
      api.whenPlacing('centre');

      // Then
      api.thenTheGameEndsIn('defeat');
    });
  });

  describe('a level the game cannot start', () => {
    it.each([0, -1, 1.5])(
      'should_refuse_to_start_when_the_goal_target_is_%p',
      (goals) => {
        // Given
        api.givenTheGoalTarget(goals);

        // When
        api.whenTheGameStarts();

        // Then
        api.thenTheStartIsRefusedWith(RangeError);
      },
    );

    it('should_refuse_to_start_when_an_initial_stack_has_no_chips', () => {
      // Given
      api.givenTheStack('east', []);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheStartIsRefusedWith(RangeError);
    });

    it.each([-1, 1.5, Number.NaN])(
      'should_refuse_to_start_when_a_chip_colour_is_%p',
      (chip) => {
        // Given
        api.givenTheStack('east', [0, chip]);

        // When
        api.whenTheGameStarts();

        // Then
        api.thenTheStartIsRefusedWith(RangeError);
      },
    );

    it.each([
      ['has one colour', { colors: 1, maxColorsPerStack: 1 }],
      ['has nine colours', { colors: 9 }],
      ['starts below one chip', { minHeight: 0 }],
      ['ends below its start', { maxHeight: 1 }],
      ['goes above nine chips', { maxHeight: 10 }],
      ['mixes no colour', { maxColorsPerStack: 0 }],
      ['mixes more colours than exist', { maxColorsPerStack: 5 }],
    ])('should_refuse_to_start_when_the_tray_%s', (_case, tray) => {
      // Given
      api.givenTheTray(tray);

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheStartIsRefusedWith(RangeError);
    });
  });

  describe('the tray (RN-20)', () => {
    it('should_deal_stacks_within_the_tray_limits_when_drawing_many', () => {
      // Given
      api.givenTheSeed(7).givenTheTray({ maxHeight: 6 });

      // When
      api.whenTheNextTraysAreDealt(200);

      // Then
      api.thenEveryStackKeepsTheTrayLimits();
    });

    it('should_deal_single_colour_stacks_when_the_level_allows_one_colour', () => {
      // Given
      api.givenTheSeed(9).givenTheTray({ maxColorsPerStack: 1 });

      // When
      api.whenTheNextTraysAreDealt(50);

      // Then
      api.thenEveryStackHasOneColour();
    });
  });

  describe('summaries (CU-06, CU-07)', () => {
    it('should_summarize_score_moves_and_seed_when_the_game_is_won', () => {
      // Given
      api
        .givenTheGoalTarget(1)
        .givenTheStack('east', 'tower for the tray')
        .givenPlaced('centre');

      // When
      api.whenTheGameIsSummarizedAfter(42);

      // Then
      api.thenTheSummaryIs('victory', 'the tower and the tray run', 1);
    });

    it('should_summarize_the_score_when_the_game_is_lost', () => {
      // Given
      api.givenEveryCellFilledBut('centre').givenPlaced('centre');

      // When
      api.whenTheGameIsSummarizedAfter(5);

      // Then
      api.thenTheSummaryIs('defeat', 0, 1);
    });

    it('should_return_no_summary_when_the_game_is_still_playing', () => {
      // When
      api.whenTheGameIsSummarizedAfter(1);

      // Then
      api.thenThereIsNoSummary();
    });

    it('should_keep_the_victory_when_quitting_after_the_winning_cascade', () => {
      // Given
      api
        .givenTheGoalTarget(1)
        .givenTheStack('east', 'tower for the tray')
        .givenPlacedWhileTheCascadeShows('centre');

      // When
      api.whenTheGameIsQuitAfter(30);

      // Then
      api.thenTheSummaryIs('victory', 'the tower and the tray run', 1);
    });

    it('should_summarize_a_quit_when_the_level_is_unfinished', () => {
      // When
      api.whenTheGameIsQuitAfter(30);

      // Then
      api.thenTheSummaryIs('quit', 0, 0);
    });
  });
});

describe('Hexa Sort scoring', () => {
  it.each([
    [0, 0, 0, 3],
    [13, 1, 13, 1],
    [40, 2, 20, 2],
  ])(
    'should_score_%p_points_when_%p_goals_clear_%p_chips_after_%p_transfers',
    (points, goals, chips, transfers) => {
      // Given
      const api = new SortScoringTestAPI();

      // When
      api.whenACascadeIsScored(transfers, goals, chips);

      // Then
      api.thenThePointsAre(points);
    },
  );

  it('should_score_each_chip_at_the_chip_value_when_it_is_configured', () => {
    // Given
    const api = new SortScoringTestAPI().givenTheChipValue(3);

    // When
    api.whenACascadeIsScored(1, 1, 10);

    // Then
    api.thenThePointsAre(30);
  });
});

describe('resolveCascade', () => {
  let api: SortCascadeTestAPI;

  beforeEach(() => {
    api = new SortCascadeTestAPI();
  });

  it('should_move_the_shorter_run_onto_the_longer_one_when_tops_match', () => {
    // Given
    api
      .givenTheStack('centre', ['red', 2])
      .givenTheStack('east', ['blue', 1], ['red', 3]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('east', ['blue', 1], ['red', 5])
      .thenTheCellIsEmpty('centre')
      .thenTheResolutionIs(1, 0, 0);
  });

  it('should_not_transfer_when_no_neighbour_shares_the_top_colour', () => {
    // Given
    api
      .givenTheStack('centre', ['red', 1])
      .givenTheStack('east', ['red', 1], ['blue', 1]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('centre', ['red', 1])
      .thenTheStackIs('east', ['red', 1], ['blue', 1])
      .thenTheTransfersAre(0)
      .thenTheEventsAre();
  });

  it('should_keep_transferring_when_a_transfer_exposes_a_matching_top', () => {
    // Given
    api
      .givenTheStack('centre', ['blue', 2])
      .givenTheStack('east', ['green', 1], ['blue', 1])
      .givenTheStack('far east', ['green', 2]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('centre', ['blue', 3])
      .thenTheCellIsEmpty('east')
      .thenTheStackIs('far east', ['green', 3])
      .thenTheTransfersAre(2);
  });

  it('should_gather_the_targets_own_neighbours_when_the_target_received_a_run', () => {
    // Given
    api
      .givenTheStack('centre', ['red', 1])
      .givenTheStack('east', ['red', 3])
      .givenTheStack('far east', ['red', 1]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('east', ['red', 5])
      .thenTheCellIsEmpty('centre')
      .thenTheCellIsEmpty('far east')
      .thenTheTransfersAre(2);
  });

  it('should_send_chips_to_the_resolving_cell_when_runs_tie', () => {
    // Given
    api
      .givenTheStack('centre', ['green', 1], ['red', 2])
      .givenTheStack('east', ['blue', 1], ['red', 2]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('centre', ['green', 1], ['red', 4])
      .thenTheStackIs('east', ['blue', 1]);
  });

  it('should_follow_the_geometry_order_when_neighbours_tie', () => {
    // Given
    api
      .givenTheStack('centre', ['red', 1])
      .givenTheStack('west', ['blue', 1], ['red', 3])
      .givenTheStack('south-east', ['green', 1], ['red', 3]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheStackIs('south-east', ['green', 1], ['red', 7])
      .thenTheStackIs('west', ['blue', 1])
      .thenTheCellIsEmpty('centre');
  });

  it('should_resolve_identically_when_run_twice_on_the_same_board', () => {
    // Given
    api
      .givenTheStack('centre', ['blue', 1], ['red', 1])
      .givenTheStack('east', ['green', 1], ['red', 2])
      .givenTheStack('west', ['green', 1], ['blue', 1], ['red', 1])
      .givenTheStack('south-east', ['blue', 2])
      .givenTheStack('far east', ['green', 1]);

    // When
    api.whenTheSameCascadeResolvesTwice('centre');

    // Then
    api.thenBothCascadesMatch();
  });

  it('should_emit_one_stack_merged_event_when_each_transfer_happens', () => {
    // Given
    api
      .givenTheStack('centre', ['blue', 2])
      .givenTheStack('east', ['green', 1], ['blue', 1])
      .givenTheStack('far east', ['green', 2]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api
      .thenTheEventsAre(
        {
          type: 'StackMerged',
          from: 'east',
          to: 'centre',
          color: 'blue',
          count: 1,
        },
        {
          type: 'StackMerged',
          from: 'east',
          to: 'far east',
          color: 'green',
          count: 1,
        },
      )
      .thenThereIsOneMergeEventPerTransfer();
  });

  it('should_do_nothing_when_the_start_cell_is_empty', () => {
    // Given
    api.givenTheStack('east', ['red', 1]);

    // When
    api.whenTheCascadeResolvesFrom('centre');

    // Then
    api.thenTheTransfersAre(0).thenTheStackIs('east', ['red', 1]);
  });

  describe('goals (RN-23)', () => {
    it('should_remove_only_the_top_run_when_it_reaches_ten', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 3], ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheStackIs('east', ['blue', 3]).thenTheCellIsEmpty('centre');
    });

    it('should_count_only_the_run_chips_when_a_goal_completes', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 3], ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheResolutionIs(1, 1, 10);
    });

    it('should_clear_the_cell_when_the_stack_was_only_the_run', () => {
      // Given
      api.givenTheStack('centre', ['red', 2]).givenTheStack('east', ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheCellIsEmpty('east');
    });

    it('should_merge_the_rest_with_its_neighbours_when_a_goal_exposes_it', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 3], ['red', 8])
        .givenTheStack('far east', ['green', 1], ['blue', 1]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheStackIs('east', ['blue', 4])
        .thenTheStackIs('far east', ['green', 1])
        .thenTheLastEventIs({
          type: 'StackMerged',
          from: 'far east',
          to: 'east',
          color: 'blue',
          count: 1,
        });
    });

    it('should_keep_the_stack_when_its_top_run_is_nine', () => {
      // Given
      api.givenTheStack('centre', ['red', 1]).givenTheStack('east', ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheStackIs('east', ['red', 9]).thenTheResolutionIs(1, 0, 0);
    });

    it('should_not_count_buried_chips_when_the_colour_repeats_under_another', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 1])
        .givenTheStack('east', ['red', 6], ['blue', 2], ['red', 3]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheStackIs('east', ['red', 6], ['blue', 2], ['red', 4])
        .thenTheGoalsAre(0);
    });

    it('should_gather_the_whole_group_before_removing_the_run_when_it_overshoots_the_goal', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 8])
        .givenTheStack('east', ['red', 2])
        .givenTheStack('west', ['red', 2]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheCellIsEmpty('centre')
        .thenTheCellIsEmpty('east')
        .thenTheCellIsEmpty('west')
        .thenTheResolutionIs(2, 1, 12);
    });

    it('should_remove_the_stack_after_its_step_when_later_steps_could_grow_it', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 8])
        .givenTheStack('east', ['red', 3], ['blue', 1], ['red', 2])
        .givenTheStack('far east', ['blue', 2]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheCellIsEmpty('centre')
        .thenTheStackIs('east', ['red', 3])
        .thenTheStackIs('far east', ['blue', 3])
        .thenTheResolutionIs(2, 1, 10);
    });

    it('should_remove_a_source_when_its_exposed_top_run_reaches_the_size', () => {
      // Given
      api
        .givenTheGoalSize(3)
        .givenTheStack('centre', ['blue', 1])
        .givenTheStack('east', ['red', 3], ['blue', 1]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheCellIsEmpty('east')
        .thenTheStackIs('centre', ['blue', 2])
        .thenTheResolutionIs(1, 1, 3);
    });

    it('should_count_two_goals_when_one_cascade_completes_two_towers', () => {
      // Given
      api
        .givenTheStack('centre', ['blue', 9])
        .givenTheStack('east', ['green', 5], ['blue', 1])
        .givenTheStack('far east', ['green', 5]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheCellIsEmpty('centre')
        .thenTheCellIsEmpty('east')
        .thenTheCellIsEmpty('far east')
        .thenTheResolutionIs(2, 2, 20);
    });

    it('should_use_the_configured_size_when_clear_at_is_twelve', () => {
      // Given
      api
        .givenTheGoalSize(12)
        .givenTheStack('centre', ['red', 1])
        .givenTheStack('east', ['red', 10]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheStackIs('east', ['red', 11]).thenTheGoalsAre(0);
    });

    it('should_emit_goal_completed_with_the_removed_chips_when_a_run_reaches_the_goal', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 3], ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api.thenTheEventsAre(
        {
          type: 'StackMerged',
          from: 'centre',
          to: 'east',
          color: 'red',
          count: 2,
        },
        { type: 'GoalCompleted', at: 'east', color: 'red', chips: 10 },
      );
    });
  });

  describe('frames of the replay (RN-06)', () => {
    it('should_move_the_top_run_in_the_frames_when_a_stack_merges', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 1], ['red', 3]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheFramesOf(
          'east',
          [
            ['blue', 1],
            ['red', 3],
          ],
          [
            ['blue', 1],
            ['red', 5],
          ],
        )
        .thenTheFramesOf('centre', [['red', 2]], null)
        .thenTheLastFrameIsTheBoard();
    });

    it('should_show_the_rest_in_the_frames_when_a_goal_leaves_chips_below', () => {
      // Given
      api
        .givenTheStack('centre', ['red', 2])
        .givenTheStack('east', ['blue', 3], ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheFramesOf(
          'east',
          [
            ['blue', 3],
            ['red', 8],
          ],
          [
            ['blue', 3],
            ['red', 10],
          ],
          [['blue', 3]],
        )
        .thenTheLastFrameIsTheBoard();
    });

    it('should_clear_the_cell_in_the_frames_when_a_goal_completes', () => {
      // Given
      api.givenTheStack('centre', ['red', 2]).givenTheStack('east', ['red', 8]);

      // When
      api.whenTheCascadeResolvesFrom('centre');

      // Then
      api
        .thenTheFramesOf('east', [['red', 8]], [['red', 10]], null)
        .thenTheLastFrameIsTheBoard();
    });
  });
});
