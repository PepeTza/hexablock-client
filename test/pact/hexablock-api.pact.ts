import { anApiContract } from '@test/builders/api-contract/api-contract-test-api';

/**
 * Consumer-driven contract (D-05, decision 13): what the app needs from the
 * API, checked by running the real HTTP adapters against Pact's mock server.
 * The contract written to `pacts/` is copied to the backend, which verifies
 * it (backend #35). The interactions live in the Testing API
 * (`test/builders/api-contract/api-contract-test-api.ts`).
 */
describe('hexablock-api contract', () => {
  it('should_get_a_session_when_a_registered_player_logs_in', async () => {
    // Given
    const contract = anApiContract().givenARegisteredPlayer();

    // When
    await contract.whenTheAppLogsIn();

    // Then
    contract.thenItGetsASession();
  });

  it('should_get_a_renewed_session_when_a_player_refreshes_their_token', async () => {
    // Arrange
    const contract = anApiContract().givenARegisteredPlayer();

    // Act
    await contract.whenTheAppRenewsTheSession();

    // Assert
    contract.thenItGetsARenewedSession();
  });

  it('should_get_the_merged_progress_when_a_player_pushes_progress', async () => {
    // Given
    const contract = anApiContract().givenARegisteredPlayer();

    // When
    await contract.whenTheAppPushesLinesProgress();

    // Then
    contract.thenTheServerMergesIt();
  });

  it('should_get_every_game_played_when_a_player_pulls_progress', async () => {
    // Given
    const contract = anApiContract().givenAPlayerWithLinesProgress();

    // When
    await contract.whenTheAppPullsProgress();

    // Then
    contract.thenItGetsTheLinesProgress();
  });

  it('should_accept_a_score_when_a_player_submits_a_plausible_game', async () => {
    // Given
    const contract = anApiContract().givenAPlayerWhoHasNotSubmittedTheGame();

    // When
    await contract.whenTheAppSubmitsAPlausibleScore();

    // Then
    contract.thenTheScoreIsAccepted();
  });

  it('should_download_the_published_levels_when_the_app_refreshes_content', async () => {
    // Given
    const contract = anApiContract().givenAPublishedSortLevel();

    // When
    await contract.whenTheAppRefreshesSortLevels();

    // Then
    contract.thenItGetsTheSortLevels();
  });
});
