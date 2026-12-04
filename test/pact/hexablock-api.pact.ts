import { anApiContract } from '@test/builders/api-contract-test-builder';

/**
 * Consumer-driven contract (D-05, decision 13): what the app needs from the
 * API, checked by running the real HTTP adapters against Pact's mock server.
 * The contract written to `pacts/` is copied to the backend, which verifies
 * it (backend #35). The interactions live in the Testing API
 * (`test/builders/api-contract-test-builder.ts`).
 */
describe('hexablock-api contract', () => {
  it('should_get_a_session_when_a_registered_player_logs_in', async () => {
    // Arrange and Act
    const api = await anApiContract()
      .givenARegisteredPlayer()
      .whenTheAppLogsIn();

    // Assert
    api.thenItGetsASession();
  });

  it('should_get_the_merged_progress_when_a_player_pushes_progress', async () => {
    // Arrange and Act
    const api = await anApiContract()
      .givenARegisteredPlayer()
      .whenTheAppPushesLinesProgress();

    // Assert
    api.thenTheServerMergesIt();
  });

  it('should_get_every_game_played_when_a_player_pulls_progress', async () => {
    // Arrange and Act
    const api = await anApiContract()
      .givenAPlayerWithLinesProgress()
      .whenTheAppPullsProgress();

    // Assert
    api.thenItGetsTheLinesProgress();
  });

  it('should_accept_a_score_when_a_player_submits_a_plausible_game', async () => {
    // Arrange and Act
    const api = await anApiContract()
      .givenAPlayerWhoHasNotSubmittedTheGame()
      .whenTheAppSubmitsAPlausibleScore();

    // Assert
    api.thenTheScoreIsAccepted();
  });

  it('should_download_the_published_levels_when_the_app_refreshes_content', async () => {
    // Arrange and Act
    const api = await anApiContract()
      .givenAPublishedSortLevel()
      .whenTheAppRefreshesSortLevels();

    // Assert
    api.thenItGetsTheSortLevels();
  });
});
