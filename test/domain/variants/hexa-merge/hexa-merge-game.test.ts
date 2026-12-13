import { MergeGameTestAPI } from '@test/builders/merge-game/merge-game-test-api';
import { MergeVariantFactoryTestAPI } from '@test/builders/merge-game/merge-variant-factory-test-api';
import { MergeLineTestAPI } from '@test/builders/merge-game/merge-line-test-api';

describe('Hexa Merge game session', () => {
  describe('starting a game', () => {
    it('should_start_a_nineteen_cell_board_with_two_tiles_when_a_game_begins', () => {
      // Given
      const api = new MergeGameTestAPI();

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheBoardHasCells(19).thenTheBoardHoldsTiles(2);
    });

    it('should_place_the_starting_tiles_away_from_the_border_when_a_game_begins', () => {
      // Given
      const api = new MergeGameTestAPI();

      // When
      api.whenTheGameStarts();

      // Then: RN-44.
      api.thenTheStartingTilesAreAwayFromTheBorder();
    });

    it('should_start_the_same_board_when_two_games_share_a_seed', () => {
      // Given
      const api = new MergeGameTestAPI().givenTheSeed(42);

      // When
      api.whenTwoGamesStartWithTheSameSeed();

      // Then
      api.thenBothGamesStartTheSame().thenTheGameKeepsItsSeed();
    });

    it('should_play_on_a_bigger_board_when_the_radius_is_configured', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenABoardOfRadius(3)
        .givenATileAt(-3, 0, 2)
        .givenTheNextTileIs(4);

      // When
      api.whenSliding('EAST');

      // Then
      api
        .thenTheBoardHasCells(37)
        .thenTheSlideIsApplied()
        .thenTheTileAtIs(3, 0, 2);
    });

    it.each([
      [
        'the_target_tile_is_not_a_power_of_two',
        (api: MergeGameTestAPI) => api.givenTheTargetTile(3),
      ],
      [
        'the_spawn_pool_is_empty',
        (api: MergeGameTestAPI) => api.givenTheSpawnPool([]),
      ],
      [
        'the_spawn_pool_has_no_weight',
        (api: MergeGameTestAPI) => api.givenTheSpawnPool([[2, 0]]),
      ],
      [
        'the_starting_tile_count_is_negative',
        (api: MergeGameTestAPI) => api.givenAStartingTileCountOf(-1),
      ],
      [
        'more_starting_tiles_than_inner_cells',
        (api: MergeGameTestAPI) => api.givenAStartingTileCountOf(8),
      ],
    ])('should_refuse_to_start_when_%s', (_condition, given) => {
      // Given
      const api = given(new MergeGameTestAPI());

      // When
      api.whenTheGameStarts();

      // Then
      api.thenTheStartIsRefusedWith(RangeError);
    });
  });

  describe('sliding in the six hexagonal directions', () => {
    it.each([
      ['EAST', 2, 0],
      ['WEST', -2, 0],
      ['SOUTH_EAST', 0, 2],
      ['NORTH_WEST', 0, -2],
      ['SOUTH_WEST', -2, 2],
      ['NORTH_EAST', 2, -2],
    ] as const)(
      'should_slide_a_centre_tile_to_the_far_border_when_sliding_%s',
      (direction, q, r) => {
        // Given
        const api = new MergeGameTestAPI()
          .givenATileAt(0, 0, 2)
          .givenTheNextTileIs(4);

        // When
        api.whenSliding(direction);

        // Then
        api
          .thenTheSlideIsApplied()
          .thenTheTileAtIs(q, r, 2)
          .thenTheBoardHoldsTiles(2);
      },
    );

    it('should_not_spawn_or_use_randomness_when_a_slide_is_rejected', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenTheSeed(10)
        .givenATileAt(2, 0, 2)
        .givenTheyAlreadySlid('EAST');

      // When
      api.whenSliding('WEST');

      // Then
      api
        .thenTheSlideIsApplied()
        .thenTheBoardIsAsIfTheRejectedSlideNeverHappened();
    });

    it('should_reject_a_direction_outside_the_board_geometry', () => {
      // Given
      const api = new MergeGameTestAPI().givenATileAt(0, 0, 2);

      // When
      api.whenSlidingInADirectionOutsideTheBoard();

      // Then
      api.thenTheSlideIsRejectedAsAnInvalidDirection();
    });
  });

  describe('target tile and defeat', () => {
    const twoFoursTowardsTarget8 = (api: MergeGameTestAPI): MergeGameTestAPI =>
      api
        .givenTheTargetTile(8)
        .givenTheTiles([
          [-2, 0, 4],
          [0, 0, 4],
        ])
        .givenTheNextTileIs(2);

    it('should_not_announce_the_target_again_when_the_next_slide_is_played', () => {
      // Given: EAST forms an 8 in the bottom row; the two 4s on the east
      // border then merge into a second 8 when sliding SOUTH_EAST.
      const api = twoFoursTowardsTarget8(new MergeGameTestAPI())
        .givenTheTiles([
          [2, -2, 4],
          [2, -1, 4],
        ])
        .givenTheyAlreadySlid('EAST');

      // When
      api.whenSliding('SOUTH_EAST');

      // Then
      api
        .thenTheTileAtIs(2, -1, 8)
        .thenTheTargetIsNotAnnounced()
        .thenTheTargetIsMarkedReached();
    });

    it('should_end_in_defeat_when_the_board_fills_with_no_moves_left', () => {
      // Given
      const api = new MergeGameTestAPI().givenTheGameIsOneMoveFromDefeat();

      // When
      api.whenSliding('EAST');

      // Then
      api.thenTheSlideIsApplied().thenTheGameIsLost();
    });

    it('should_keep_playing_when_the_board_is_full_but_a_merge_remains', () => {
      // Given: the spawned 128 lands next to the 128 already there.
      const api = new MergeGameTestAPI()
        .givenABoardOfRadius(1)
        .givenTheTiles([
          [-1, 0, 128],
          [0, 0, 256],
          [0, -1, 4],
          [1, -1, 8],
          [-1, 1, 16],
          [0, 1, 32],
        ])
        .givenTheNextTileIs(128);

      // When
      api.whenSliding('EAST');

      // Then
      api
        .thenTheSlideIsApplied()
        .thenTheBoardHoldsTiles(7)
        .thenTheGameIsStillPlaying();
    });
  });

  describe('undo of one move, without redo (RN-31)', () => {
    it('should_replay_the_same_slide_when_the_last_slide_is_undone', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenTheSeed(77)
        .givenTheTargetTile(4)
        .givenTheTiles([
          [-2, 0, 2],
          [0, 0, 2],
        ])
        .givenTheyAlreadySlid('EAST');

      // When
      api.whenTheLastSlideIsUndoneAndPlayedAgain();

      // Then: board, score, target flag and random state were all restored.
      api.thenTheBoardMatchesTheFirstTime();
    });

    it('should_deal_the_same_spawn_from_the_advanced_seed_when_a_later_slide_is_undone', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenTheSeed(42)
        .givenTheSpawnPool([
          [2, 1],
          [4, 1],
        ])
        .givenTheTiles([
          [-2, 0, 2],
          [0, 0, 2],
        ])
        .givenTheyAlreadySlid('EAST')
        .givenTheyAlreadySlid('WEST');

      // When
      api.whenTheLastSlideIsUndoneAndPlayedAgain();

      // Then: the advanced seed state was cloned, not reset or shared.
      api
        .thenEarlierSlidesSpawnedDifferentValues()
        .thenTheBoardMatchesTheFirstTime();
    });

    it('should_refuse_a_second_undo_when_only_one_is_allowed', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenATileAt(0, 0, 2)
        .givenTheyAlreadySlid('EAST')
        .givenTheyAlreadyUndid();

      // When
      api.whenUndoing();

      // Then
      api.thenTheUndoIsRefused();
    });

    it('should_refuse_redo_when_a_slide_was_undone', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenATileAt(0, 0, 2)
        .givenTheyAlreadySlid('EAST')
        .givenTheyAlreadyUndid();

      // When
      api.whenRedoing();

      // Then
      api.thenTheRedoIsRefused();
    });

    it('should_allow_two_undos_when_the_allowance_is_two', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenAnUndoAllowanceOf(2)
        .givenATileAt(0, 0, 2)
        .givenTheNextTileIs(4)
        .givenTheyAlreadySlid('EAST')
        .givenTheyAlreadySlid('WEST')
        .givenTheyAlreadyUndid();

      // When
      api.whenUndoing();

      // Then
      api.thenTheUndoIsAccepted();
    });

    it('should_refuse_undo_when_the_game_is_lost', () => {
      // Given
      const api = new MergeGameTestAPI()
        .givenTheGameIsOneMoveFromDefeat()
        .givenTheyAlreadySlid('EAST');

      // When
      api.whenUndoing();

      // Then
      api.thenTheUndoIsRefused();
    });
  });
});

describe.each(['hexagonal', 'square'] as const)(
  'Hexa Merge rules on a line, in the %s geometry',
  (geometry) => {
    let api: MergeLineTestAPI;

    beforeEach(() => {
      api = new MergeLineTestAPI(geometry);
    });

    describe('merging equal tiles and scoring', () => {
      it('should_merge_two_equal_tiles_at_the_far_end_when_sliding_along_the_line', () => {
        // Given
        api.givenTheLine(2, 2);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheSlideIsApplied().thenTheLineEndsWith(4).thenTheScoreIs(4);
      });

      it('should_merge_each_equal_pair_once_when_four_equal_tiles_collide', () => {
        // Given
        api.givenTheLine(2, 2, 2, 2).givenTheNextTileIs(8);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheLineEndsWith(4, 4).thenTilesMergedTimes(2);
      });

      it('should_score_the_merged_values_when_tiles_merge', () => {
        // Given
        api.givenTheLine(2, 2, 2, 2).givenTheNextTileIs(8);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheScoreIs(8);
      });

      it('should_spawn_one_tile_when_a_slide_is_applied', () => {
        // Given
        api.givenTheLine(2, 2, 2, 2).givenTheNextTileIs(8);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenOneTileSpawns();
      });

      it('should_merge_the_pair_nearest_the_border_first_when_three_equal_tiles_collide', () => {
        // Given
        api.givenTheLine(2, 2, 2, null).givenTheNextTileIs(8);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheLineEndsWith(2, 4).thenTheScoreIs(4);
      });

      it('should_allow_a_merge_only_move_when_tiles_already_touch_the_border', () => {
        // Given
        api.givenTheLine(null, null, 4, 4).givenTheNextTileIs(2);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheSlideIsApplied().thenTheLineEndsWith(8).thenTheScoreIs(8);
      });

      it('should_reject_the_slide_when_no_tile_can_move', () => {
        // Given
        api.givenTheLine(null, null, null, 2);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api
          .thenTheSlideIsRejectedAsNoTileMoved()
          .thenTheLineReads(null, null, null, 2);
      });
    });

    describe('tile movement', () => {
      it('should_report_where_each_tile_ends_when_tiles_slide_and_merge', () => {
        // Given
        api.givenTheLine(2, 2, null, 4);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then: the 4 stays; both 2s travel to the cell where they merge.
        api.thenTheLineEndsWith(4, 4).thenTheTilesMoved([3, 3], [1, 2], [0, 2]);
      });

      it('should_report_a_tile_in_place_when_it_does_not_move', () => {
        // Given
        api.givenTheLine(2, null, null, 4);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then: the 4 already sits at the far end and is reported where it is.
        api.thenTheTilesMoved([3, 3], [0, 2]);
      });
    });

    describe('target tile', () => {
      it('should_announce_the_target_when_the_target_tile_is_formed', () => {
        // Given
        api.givenTheTargetTile(8).givenTheLine(4, null, 4);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheLineEndsWith(8).thenTheTargetIsAnnounced();
      });

      it('should_keep_playing_when_the_target_tile_is_formed', () => {
        // Given
        api.givenTheTargetTile(8).givenTheLine(4, null, 4);

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api.thenTheTargetIsMarkedReached().thenTheGameIsStillPlaying();
      });

      it('should_reach_the_target_when_the_cells_are_letters', () => {
        // Given
        api.givenTheLetters('B', 'B');

        // When
        api.whenSlidingTowardsTheFarEnd();

        // Then
        api
          .thenTheSlideIsApplied()
          .thenTheLineEndsWith('C')
          .thenTheScoreIs(10)
          .thenTheTargetIsAnnounced()
          .thenTheTargetIsMarkedReached();
      });
    });
  },
);

describe('MergeVariantFactory', () => {
  it('should_create_a_seeded_session_when_the_factory_starts_a_game', () => {
    // Given
    const api = new MergeVariantFactoryTestAPI();

    // When
    api.whenTheFirstSlideIsPlayed();

    // Then
    api.thenItIsASeededEndlessVariant().thenATileSpawns();
  });

  it('should_use_the_given_board_radius_when_the_start_options_name_one', () => {
    // Given
    const api =
      new MergeVariantFactoryTestAPI().givenTheStartOptionsNameABoardRadiusOf(
        3,
      );

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheBoardHasCells(37);
  });

  it('should_use_the_configured_board_radius_when_the_start_options_name_none', () => {
    // Given
    const api = new MergeVariantFactoryTestAPI();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheBoardHasCells(19);
  });

  it('should_refuse_to_start_when_no_seed_is_given', () => {
    // Given
    const api = new MergeVariantFactoryTestAPI().givenNoSeed();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheStartIsRefusedWith(RangeError);
  });

  it('should_report_listener_errors_without_throwing_when_on_listener_error_is_provided', () => {
    // Given
    const api =
      new MergeVariantFactoryTestAPI().givenAThrowingListenerWithAnErrorHandler();

    // When
    api.whenTheFactoryStartsAGame();

    // Then
    api.thenTheListenerErrorIsReportedWithoutThrowing('GameStarted');
  });

  it('should_record_a_new_high_score_when_the_score_beats_it', () => {
    // Given
    const api = new MergeVariantFactoryTestAPI().givenAHighScoreOf(256);

    // When
    api.whenAGameEndsWithAScoreOf(512);

    // Then
    api.thenItIsANewRecord().thenTheHighScoreBecomes(512);
  });

  it('should_keep_the_progress_when_the_score_only_ties_it', () => {
    // Given
    const api = new MergeVariantFactoryTestAPI().givenAHighScoreOf(256);

    // When
    api.whenAGameEndsWithAScoreOf(256);

    // Then
    api.thenItIsNotANewRecord().thenTheProgressIsUnchanged();
  });
});
