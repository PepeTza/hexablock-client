import { AppLevelProgressTestAPI } from '@test/builders/app-wiring/app-level-progress-test-api';

describe('the level progress of the composition root', () => {
  let progress: AppLevelProgressTestAPI;

  beforeEach(() => {
    progress = new AppLevelProgressTestAPI();
  });

  afterEach(() => {
    progress.close();
  });

  it('should_complete_the_level_and_unlock_the_next_one_when_a_fit_level_is_finished', async () => {
    // Given
    progress.givenTheAppBundlesThreeFitLevels();

    // When
    await progress.whenTheFitLevelIsFinished(1);

    // Then
    progress
      .thenTheFinishUnlockedTheLevelOfOrder(2)
      .thenTheSelectionShows(
        { order: 1, locked: false, completed: true },
        { order: 2, locked: false, completed: false },
        { order: 3, locked: true, completed: false },
      );
  });

  it('should_keep_the_earlier_levels_completed_when_the_next_fit_level_is_finished', async () => {
    // Given
    progress.givenTheAppBundlesThreeFitLevels();

    // When
    await progress.whenTheFitLevelIsFinished(1);
    await progress.whenTheFitLevelIsFinished(2);

    // Then
    progress
      .thenTheFinishUnlockedTheLevelOfOrder(3)
      .thenTheSelectionShows(
        { order: 1, locked: false, completed: true },
        { order: 2, locked: false, completed: true },
        { order: 3, locked: false, completed: false },
      );
  });

  it('should_keep_the_stars_earned_when_a_fit_level_is_finished', async () => {
    // Given
    progress.givenTheAppBundlesThreeFitLevels();

    // When
    await progress.whenTheFitLevelIsFinished(1);

    // Then
    progress.thenTheSelectionKeepsTheStarsOfTheFinish();
  });

  it('should_start_a_downloaded_fit_level_when_its_spec_is_valid', async () => {
    // Given
    progress
      .givenOnlyTheFirstFitLevelIsBundled()
      .givenTheServerPublishesAFitLevel(2);

    // When
    await progress.whenTheAppOpensAndStoresLevels();
    await progress.whenTheDownloadedFitLevelIsStarted();

    // Then
    progress.thenTheBoardHoldsTheCellsOfTheDownloadedFigure();
  });

  it('should_reward_the_stars_of_the_downloaded_thresholds_when_a_downloaded_fit_level_is_finished', async () => {
    // Given
    progress
      .givenOnlyTheFirstFitLevelIsBundled()
      .givenTheServerPublishesAFitLevel(2);

    // When
    await progress.whenTheAppOpensAndStoresLevels();
    await progress.whenTheDownloadedFitLevelIsFinished();

    // Then
    progress.thenTheFinishRewardsTheStarsOfTheDownloadedThresholds();
  });
});
