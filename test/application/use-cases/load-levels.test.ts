import { LoadLevelsTestAPI } from '@test/builders/level-selection/load-levels-test-api';

describe('LoadLevelsUseCase', () => {
  let api: LoadLevelsTestAPI;

  beforeEach(() => {
    api = new LoadLevelsTestAPI();
  });

  it('should_list_the_levels_in_order_with_only_the_first_unlocked_when_the_player_has_no_progress', async () => {
    // Given (CU-08)
    api.givenTheLevels(20, 10).givenNoProgress();

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenTheLevelsAreListedAs('fit-10', 'fit-20')
      .thenOnlyTheseLevelsAreUnlocked('fit-10')
      .thenTheTotalsAre(0, 0);
  });

  it('should_unlock_the_next_level_when_the_previous_one_is_completed', async () => {
    // Given
    api.givenTheLevels(1, 2, 3).givenTheLevelWasCompleted(1);

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api.thenOnlyTheseLevelsAreUnlocked('fit-1', 'fit-2');
  });

  it('should_unlock_the_next_published_level_across_order_gaps', async () => {
    // Given
    api.givenTheLevels(10, 1, 5).givenTheLevelWasCompleted(1);

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenTheLevelsAreListedAs('fit-1', 'fit-5', 'fit-10')
      .thenOnlyTheseLevelsAreUnlocked('fit-1', 'fit-5');
  });

  it('should_keep_the_next_level_locked_when_the_previous_one_was_left_unfinished', async () => {
    // Given
    api.givenTheLevels(1, 2).givenTheLevelWasLeftUnfinished(1, 150);

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenOnlyTheseLevelsAreUnlocked('fit-1')
      .thenTheLevelShows('fit-1', {
        completed: false,
        stars: 0,
        bestScore: 150,
      })
      .thenTheTotalsAre(0, 0);
  });

  it('should_show_the_saved_stars_and_totals_when_levels_were_completed', async () => {
    // Given: progress of a level no longer listed does not count.
    api
      .givenTheLevels(1, 2)
      .givenTheLevelWasCompleted(1, 3, 830)
      .givenALevelNoLongerListedWasCompleted();

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenTheLevelShows('fit-1', { completed: true, stars: 3, bestScore: 830 })
      .thenTheLevelShows('fit-2', { completed: false, stars: 0, bestScore: 0 })
      .thenTheTotalsAre(1, 3);
  });

  it('should_show_the_level_as_completed_when_it_has_no_stars', async () => {
    // Given: Hexa Sort levels are completed without stars.
    api.givenTheLevels(1).givenTheLevelWasCompleted(1, 0, 440);

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api
      .thenTheLevelShows('fit-1', { completed: true, stars: 0, bestScore: 440 })
      .thenTheTotalsAre(1, 0);
  });

  it('should_let_the_error_propagate_when_the_saved_progress_cannot_be_loaded', async () => {
    // Given
    api.givenTheProgressCannotBeLoaded();

    // When
    await api.whenTheLevelSelectionIsLoaded();

    // Then
    api.thenTheStorageErrorPropagates();
  });
});
