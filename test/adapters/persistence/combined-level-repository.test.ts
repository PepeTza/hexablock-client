import { CombinedLevelRepositoryTestAPI } from '@test/builders/local-database/level-store-test-apis';

describe('CombinedLevelRepository', () => {
  let api: CombinedLevelRepositoryTestAPI;

  beforeEach(() => {
    api = new CombinedLevelRepositoryTestAPI();
  });

  it('should_list_the_bundled_levels_then_the_downloaded_ones_once_when_both_have_levels', async () => {
    // Given (RN-38): level 2 is bundled and was also downloaded.
    api.givenTheBundledLevels(1, 2).givenTheDownloadedLevels(2, 3);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1, 2, 3);
  });

  it('should_list_the_levels_by_order_when_a_downloaded_level_falls_between_bundled_ones', async () => {
    // Given (RN-37): published levels are placed by their order.
    api.givenTheBundledLevels(1, 3).givenTheDownloadedLevels(2);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1, 2, 3);
  });

  it('should_list_the_downloaded_level_instead_of_a_bundled_one_when_both_have_the_same_order', async () => {
    // Given (RN-37): a bundled fixture at order 1 and the published level 1.
    api.givenABundledFixtureAt(1).givenTheDownloadedLevels(1);

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheListIs(1);
  });

  it('should_find_a_downloaded_level_by_id_when_it_is_not_bundled', async () => {
    // Given
    api.givenTheBundledLevels(1, 2).givenTheDownloadedLevels(3);

    // When
    await api.whenTheLevelIsLookedUp(3);

    // Then
    api.thenTheLevelFoundIs(3);
  });

  it('should_return_null_when_no_source_has_the_level', async () => {
    // Given
    api.givenTheBundledLevels(1).givenTheDownloadedLevels(2);

    // When
    await api.whenTheLevelIsLookedUp(4);

    // Then
    api.thenNoLevelIsFound();
  });
});
