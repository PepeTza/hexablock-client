import { AppLoadFailureTestAPI } from '@test/builders/app-wiring/app-load-failure-test-api';

describe('the wired load use cases', () => {
  let api: AppLoadFailureTestAPI;

  beforeEach(() => {
    api = new AppLoadFailureTestAPI();
  });

  afterEach(() => {
    api.close();
  });

  it('should_return_a_failure_and_log_an_error_when_the_levels_cannot_be_loaded', async () => {
    // Given
    api.givenTheLevelsCannotBeLoaded();

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenTheLevelSelectionFailsWithTheStorageError()
      .thenAnErrorIsLoggedFor('LoadLevels');
  });

  it('should_show_no_progress_and_log_an_error_when_the_progress_cannot_be_loaded', async () => {
    // Given
    api.givenTheProgressCannotBeLoaded();

    // When
    await api.whenTheMainMenuIsLoaded();

    // Then
    api
      .thenTheMenuShowsNoProgress()
      .thenAnErrorIsLoggedFor('LoadProgressSummary');
  });
});
