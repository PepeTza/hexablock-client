import { SqliteLevelStoreTestAPI } from '@test/builders/local-database/level-store-test-apis';

describe('SqliteLevelStore', () => {
  let api: SqliteLevelStoreTestAPI;

  beforeEach(() => {
    api = new SqliteLevelStoreTestAPI();
  });

  it('should_list_the_downloaded_levels_in_order_when_the_database_is_opened_again', async () => {
    // Given (RN-38): downloaded out of order, then the app was closed.
    api.givenTheDownloadedLevels(2, 1).givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheLevelsAreListed();

    // Then
    api.thenTheStoredLevelsAre(1, 2);
  });

  it('should_find_a_downloaded_level_by_id_when_it_is_stored', async () => {
    // Given
    api.givenTheDownloadedLevels(1, 2);

    // When
    await api.whenTheLevelIsLookedUp(2);

    // Then
    api.thenTheLevelFoundIs(2);
  });

  it('should_return_null_when_the_level_was_not_downloaded', async () => {
    // Given
    api.givenTheDownloadedLevels(1);

    // When
    await api.whenTheLevelIsLookedUp(3);

    // Then
    api.thenNoLevelIsFound();
  });

  it('should_keep_a_stored_level_as_it_is_when_it_is_appended_again', async () => {
    // Given (RN-37): a published level never changes.
    api.givenTheDownloadedLevels(1);

    // When
    await api.whenTheLevelIsDownloadedAgainWithAnotherSpec(1);

    // Then
    api.thenTheStoredLevelsAre(1);
  });

  it('should_keep_none_of_the_download_when_one_level_cannot_be_stored', async () => {
    // Given (CU-15): writing the second level of the download fails.
    api.givenTheDiskFailsOnTheLevel(2);

    // When
    await api.whenTheLevelsAreDownloaded(1, 2, 3);

    // Then
    api.thenItFailsNaming('disk full').thenNothingIsStored();
  });
});
