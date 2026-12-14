import { LoadProgressSummaryTestAPI } from '@test/builders/progress-summary/load-progress-summary-test-api';

describe('LoadProgressSummaryUseCase', () => {
  let api: LoadProgressSummaryTestAPI;

  beforeEach(() => {
    api = new LoadProgressSummaryTestAPI();
  });

  it('should_return_the_high_score_and_completed_levels_of_each_variant_when_progress_exists', async () => {
    // Given (CU-08 summary, HU01)
    api
      .givenTheHighScoreOf('hexa-lines', 1200)
      .givenTheLevelsPlayedIn('hexa-fit', 2);

    // When
    await api.whenTheSummaryIsLoadedFor('hexa-lines', 'hexa-fit');

    // Then
    api.thenTheSummariesAre(
      { gameId: 'hexa-lines', highScore: 1200, completedLevels: 0 },
      { gameId: 'hexa-fit', highScore: 0, completedLevels: 2 },
    );
  });

  it('should_exclude_synced_completions_for_levels_missing_on_this_phone', async () => {
    // Given
    api.givenTheLevelsPlayedIn('hexa-fit', 3).givenOnlyThisManyLocalLevels(2);

    // When
    await api.whenTheSummaryIsLoadedFor('hexa-fit');

    // Then
    api.thenTheSummariesAre({
      gameId: 'hexa-fit',
      highScore: 0,
      completedLevels: 2,
    });
  });

  it('should_return_a_zero_summary_when_no_progress_is_saved', async () => {
    // Given
    api.givenNoProgressIsSaved();

    // When
    await api.whenTheSummaryIsLoadedFor('hexa-merge');

    // Then
    api.thenTheSummariesAre({
      gameId: 'hexa-merge',
      highScore: 0,
      completedLevels: 0,
    });
  });

  it('should_count_only_completed_levels_when_some_levels_are_unfinished', async () => {
    // Given
    api.givenTheLevelsPlayedIn('hexa-sort', 2, 1);

    // When
    await api.whenTheSummaryIsLoadedFor('hexa-sort');

    // Then
    api.thenTheSummariesAre({
      gameId: 'hexa-sort',
      highScore: 0,
      completedLevels: 2,
    });
  });

  it('should_let_the_error_propagate_when_the_saved_progress_cannot_be_loaded', async () => {
    // Given
    api.givenTheProgressCannotBeLoaded();

    // When
    await api.whenTheSummaryIsLoadedFor('hexa-lines');

    // Then
    api.thenTheStorageErrorPropagates();
  });
});
