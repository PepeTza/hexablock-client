import { AppLevelsTestAPI } from '@test/builders/app-wiring/app-levels-test-api';

describe('the levels of the composition root', () => {
  let levels: AppLevelsTestAPI;

  beforeEach(() => {
    levels = new AppLevelsTestAPI();
  });

  afterEach(() => {
    levels.close();
  });

  it('should_list_every_bundled_sort_level_when_sort_levels_are_loaded', async () => {
    // Given the levels bundled with the app

    // When
    await levels.whenTheLevelsAreLoaded('sort');

    // Then
    levels
      .thenEachOrderKeepsItsOriginalLevel()
      .thenOnlyTheFirstLevelIsUnlocked();
  });

  it('should_list_every_bundled_fit_level_when_fit_levels_are_loaded', async () => {
    // Given the levels bundled with the app

    // When
    await levels.whenTheLevelsAreLoaded('fit');

    // Then
    levels
      .thenEachOrderKeepsItsOriginalLevel()
      .thenOnlyTheFirstLevelIsUnlocked();
  });

  it('should_start_a_downloaded_sort_level_when_it_is_not_bundled', async () => {
    // Given
    levels.givenTheServerPublishesASortLevelAfterTheBundledOnes();

    // When
    await levels.whenTheAppOpensAndStoresLevels();
    await levels.whenTheDownloadedSortLevelIsStarted();

    // Then
    levels.thenTheLevelStartedWithTheGoalsOfItsSpec();
  });

  it('should_reject_a_downloaded_sort_level_when_its_spec_is_invalid', async () => {
    // Given
    levels
      .givenTheServerPublishesASortLevelAfterTheBundledOnes()
      .givenTheServerPublishesASortLevelWithNoGoals();

    // When
    await levels.whenTheAppOpensAndStoresLevels();
    await levels.whenThePublishedLevelsAreLookedUp();

    // Then
    levels.thenOnlyTheValidLevelIsFound();
  });

  it('should_report_no_level_when_the_level_lookup_fails', async () => {
    // Given
    levels.givenTheBundledLevelsCannotBeRead();

    // When
    await levels.whenTheFirstLevelIsLookedUp('sort');

    // Then
    levels.thenNoLevelIsFound();
  });

  it('should_keep_the_bundled_sort_level_when_a_downloaded_one_conflicts_with_its_order', async () => {
    // Given
    levels.givenTheServerPublishesASortLevelForTheSecondOrder();

    // When
    await levels.whenTheAppOpensAndStoresLevels();
    await levels.whenTheLevelsAreLoaded('sort');

    // Then
    levels.thenEachOrderKeepsItsOriginalLevel();
  });

  it('should_keep_the_bundled_fit_level_when_a_downloaded_one_conflicts_with_its_order', async () => {
    // Given
    levels.givenTheServerPublishesAFitLevel(1);

    // When
    await levels.whenTheAppOpensAndStoresLevels();
    await levels.whenTheLevelsAreLoaded('fit');

    // Then
    levels.thenEachOrderKeepsItsOriginalLevel();
  });

  it('should_keep_the_bundled_level_when_a_downloaded_fit_level_is_invalid', async () => {
    // Given
    levels.givenTheServerPublishesAFitLevel(3, false);

    // When
    await levels.whenTheAppOpensAndStoresNothing();
    await levels.whenTheLevelsAreLoaded('fit');

    // Then
    levels.thenEachOrderKeepsItsOriginalLevel();
  });

  it('should_find_no_level_when_the_level_id_is_unknown', async () => {
    // Given the levels bundled with the app

    // When
    await levels.whenAnUnknownLevelIsLookedUp('fit');

    // Then
    levels.thenNoLevelIsFound();
  });

  it('should_list_the_bundled_and_the_downloaded_levels_when_a_new_variant_is_registered', async () => {
    // Given
    levels
      .givenTheFifthVariantIsRegistered('with-a-validator')
      .givenTheServerPublishesALevelOfTheFifthVariant(2);

    // When
    await levels.whenTheAppOpensAndStoresLevels();
    await levels.whenTheLevelsAreLoaded('quest');

    // Then
    levels.thenEachOrderKeepsItsOriginalLevel();
  });

  it('should_reject_the_downloaded_levels_when_the_variant_is_registered_without_a_validator', async () => {
    // Given
    levels
      .givenTheFifthVariantIsRegistered('without-a-validator')
      .givenTheServerPublishesALevelOfTheFifthVariant(1);

    // When
    await levels.whenTheAppOpensAndStoresNothing();
    await levels.whenTheLevelsAreLoaded('quest');

    // Then
    levels.thenTheLevelsWereRefusedForLackingAValidator().thenNoLevelIsListed();
  });
});
