import type { UseCaseFailure } from '@test/builders/app-presenters/failing-use-case';
import { LeaderboardPresenterTestAPI } from '@test/builders/app-presenters/leaderboard-presenter-test-api';

const FAILURES: UseCaseFailure[] = ['returns-an-error', 'throws'];

describe('LeaderboardPresenter', () => {
  let leaderboard: LeaderboardPresenterTestAPI;

  beforeEach(() => {
    leaderboard = new LeaderboardPresenterTestAPI();
  });

  it('should_highlight_the_player_row_when_they_are_in_the_top', async () => {
    // Given
    leaderboard.givenThePlayerIsInTheTop();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard
      .thenTheRowsAre(
        {
          key: '1-ana',
          rankLabel: '#1',
          username: 'ana',
          scoreLabel: '15230',
          isMe: false,
        },
        {
          key: '2-test_player',
          rankLabel: '#2',
          username: 'test_player',
          scoreLabel: '8120',
          isMe: true,
        },
      )
      .thenThePositionReads('Your position: #2 · 8120')
      .thenTheEmptyLabelIs(null);
  });

  it('should_show_the_player_position_when_they_are_outside_the_top', async () => {
    // Given
    leaderboard.givenThePlayerIsOutsideTheTop();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard
      .thenThePositionReads('Your position: #74 · 1200')
      .thenNoRowIsThePlayer();
  });

  it('should_say_the_player_has_no_score_when_me_is_null', async () => {
    // Given
    leaderboard.givenThePlayerHasNoScoreYet();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard
      .thenThePositionReads('You have no score in this table yet.')
      .thenTheEmptyLabelIs(null);
  });

  it('should_show_an_empty_table_label_when_nobody_has_scored_yet', async () => {
    // Given
    leaderboard.givenNobodyHasScoredYet();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard.thenTheEmptyLabelIs('No scores yet. Be the first!');
  });

  it('should_invite_to_register_when_the_player_is_a_guest', async () => {
    // Given
    leaderboard.givenThePlayerIsInTheTop().givenTheSessionIs('none');

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard.thenAnAccountIsAskedFor(
      'Create an account to see the leaderboard and appear in it.',
      'Go to account',
    );
  });

  it('should_ask_to_log_in_again_when_the_session_has_expired', async () => {
    // Given
    leaderboard.givenThePlayerIsInTheTop().givenTheServerRejectsTheToken();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard.thenAnAccountIsAskedFor(
      'Your session expired. Log in again to see the leaderboard.',
      'Go to account',
    );
  });

  it('should_show_an_offline_notice_when_the_server_cannot_be_reached', async () => {
    // Given
    leaderboard.givenThePlayerIsInTheTop().givenTheServerIsOffline();

    // When
    await leaderboard.whenThePlayerOpensTheTable();

    // Then
    leaderboard.thenTheNoticeReads(
      'Could not reach the server. Check your connection and try again.',
    );
  });

  it('should_show_a_not_found_notice_when_the_table_does_not_exist', async () => {
    // Given
    leaderboard.givenTheTableDoesNotExist();

    // When
    await leaderboard.whenThePlayerOpensTheTable({
      gameId: 'hexa-sort',
      levelId: 'missing',
    });

    // Then
    leaderboard.thenTheNoticeReads('This table has no leaderboard yet.');
  });

  it.each(FAILURES)(
    'should_show_an_unexpected_notice_when_the_use_case_fails (%s)',
    async (failure) => {
      // Given
      leaderboard.givenTheLeaderboardFails(failure);

      // When
      await leaderboard.whenThePlayerOpensTheTable();

      // Then
      leaderboard.thenTheNoticeReads('Something went wrong. Try again.');
    },
  );

  it('should_offer_each_menu_variant_by_name_when_choosing_a_variant', () => {
    // Given
    leaderboard
      .givenAHighScoreVariant('variant-b', 'Variant B')
      .givenALevelBasedVariant('variant-a', 'Variant A');

    // When
    leaderboard.whenThePlayerOpensTheScreen();

    // Then
    leaderboard.thenTheVariantsOfferedAre(
      { gameId: 'variant-b', name: 'Variant B' },
      { gameId: 'variant-a', name: 'Variant A' },
    );
  });

  it('should_list_global_and_each_level_when_the_variant_has_levels', async () => {
    // Given
    leaderboard
      .givenALevelBasedVariant('hexa-fit', 'Hexa Fit')
      .givenTheLevelsOf('hexa-fit', 'fit-1', 'fit-2');

    // When
    await leaderboard.whenThePlayerChoosesTheVariant('hexa-fit');

    // Then
    leaderboard.thenTheTablesOfferedAre(
      { levelId: null, label: 'Global' },
      { levelId: 'fit-1', label: 'Level 1' },
      { levelId: 'fit-2', label: 'Level 2' },
    );
  });

  it('should_display_each_levels_catalog_order_when_orders_have_gaps', async () => {
    // Given
    leaderboard
      .givenALevelBasedVariant('hexa-fit', 'Hexa Fit')
      .givenTheLevelsWithOrders(
        'hexa-fit',
        { id: 'fit-1', order: 1 },
        { id: 'fit-5', order: 5 },
      );

    // When
    await leaderboard.whenThePlayerChoosesTheVariant('hexa-fit');

    // Then
    leaderboard.thenTheTablesOfferedAre(
      { levelId: null, label: 'Global' },
      { levelId: 'fit-1', label: 'Level 1' },
      { levelId: 'fit-5', label: 'Level 5' },
    );
  });

  it('should_list_only_global_when_the_variant_is_endless', async () => {
    // Given
    leaderboard
      .givenAHighScoreVariant('hexa-merge', 'Hexa Merge')
      .givenTheLevelsOf('hexa-merge', 'should-not-appear');

    // When
    await leaderboard.whenThePlayerChoosesTheVariant('hexa-merge');

    // Then
    leaderboard.thenTheTablesOfferedAre({ levelId: null, label: 'Global' });
  });

  it.each(FAILURES)(
    'should_list_only_global_when_the_levels_cannot_be_loaded (%s)',
    async (failure) => {
      // Given
      leaderboard
        .givenALevelBasedVariant('hexa-fit', 'Hexa Fit')
        .givenTheLevelsOf('hexa-fit', 'fit-1')
        .givenTheLevelsCannotBeLoaded(failure);

      // When
      await leaderboard.whenThePlayerChoosesTheVariant('hexa-fit');

      // Then
      leaderboard.thenTheTablesOfferedAre({ levelId: null, label: 'Global' });
    },
  );
});
