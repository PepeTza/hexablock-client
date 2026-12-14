import { AppLeaderboardTestAPI } from '@test/builders/app-wiring/app-leaderboard-test-api';

describe('the leaderboard of the composition root', () => {
  let leaderboard: AppLeaderboardTestAPI;

  beforeEach(() => {
    leaderboard = new AppLeaderboardTestAPI();
  });

  afterEach(() => {
    leaderboard.close();
  });

  it('should_fetch_a_fresh_table_when_a_score_was_accepted', async () => {
    // Given
    leaderboard.givenThePlayerHasAPosition();

    // When
    await leaderboard.whenAnAcceptedScoreIsFollowedByReopeningTheTable();

    // Then
    leaderboard.thenTheTableWasFetchedAgain();
  });

  it('should_fetch_again_when_another_account_logs_in_within_the_cache_interval', async () => {
    // Given
    leaderboard.givenEachAccountHasItsOwnPosition();

    // When
    await leaderboard.whenAnotherAccountLogsInWithinTheCacheInterval();

    // Then
    leaderboard
      .thenTheServerWasAskedOnceForEachAccount()
      .thenEachAccountSawItsOwnPosition();
  });

  it('should_require_an_account_instead_of_serving_the_cached_table_when_the_player_logs_out', async () => {
    // Given
    leaderboard.givenThePlayerHasAPosition();

    // When
    await leaderboard.whenThePlayerLogsOutAfterLoadingTheTable();

    // Then
    leaderboard
      .thenTheServerWasAskedOnlyOnce()
      .thenAnAccountIsRequiredInsteadOfTheCachedTable();
  });
});
